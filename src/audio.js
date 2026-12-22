import { Vector3 } from 'three';

// All sound is local Web Audio synthesis: no samples, downloads or speech services.
// Six reusable spatial engine voices keep a busy dogfight bounded in cost.
export class FlightAudio {
  constructor() {
    this.enabled = true;this.volume=1;
    this.ctx = null;
    this.voices = [];
    this.nearby = [];
    this.local = new Vector3();
    this.right = new Vector3();
    this.lastImpact = -1;
    this.lastWarning = -10;
    this.shotSide = 1;
    this.events = 0;this.eventCounts={};
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = this.ctx = new Ctx();
      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? .42*this.volume : 0;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 15;
      limiter.ratio.value = 5;
      limiter.attack.value = .003;
      limiter.release.value = .18;
      this.master.connect(limiter).connect(ctx.destination);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      let smooth = 0;
      for (let i = 0; i < data.length; i++) {
        smooth = (smooth + Math.random() * 2 - 1) / 1.035;
        data[i] = smooth * .22;
      }
      this.ownEngine = this.engineVoice();this.chargeVoice=this.engineVoice();
      for (let i = 0; i < 6; i++) this.voices.push(this.engineVoice());
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled) this.unlock();
    if (this.ctx) this.master.gain.setTargetAtTime(enabled ? .42*this.volume : 0, this.ctx.currentTime, .04);
  }

  setVolume(value){this.volume=Math.max(0,Math.min(1,value));if(this.ctx)this.master.gain.setTargetAtTime(this.enabled?.42*this.volume:0,this.ctx.currentTime,.05);}

  engineVoice() {
    const ctx = this.ctx;
    const bus = ctx.createGain(); bus.gain.value = 0;
    const pan = ctx.createStereoPanner();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 600; filter.Q.value = .65;
    const noise = ctx.createBufferSource(); noise.buffer = this.noise; noise.loop = true;
    noise.connect(filter).connect(bus);
    const oscillator = ctx.createOscillator(); oscillator.type = 'sawtooth'; oscillator.frequency.value = 65;
    const lowpass = ctx.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.frequency.value = 220;
    const motor = ctx.createGain(); motor.gain.value = .09;
    oscillator.connect(lowpass).connect(motor).connect(bus);
    bus.connect(pan).connect(this.master);
    noise.start(); oscillator.start();
    return { bus, pan, filter, oscillator, motor };
  }

  tone(start, end, duration, volume, type = 'sine', pan = 0, delay = 0) {
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator(), amp = ctx.createGain(), stereo = ctx.createStereoPanner();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(15, start), t);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(15, end), t + duration);
    amp.gain.setValueAtTime(.0001, t);
    amp.gain.linearRampToValueAtTime(volume, t + .004);
    amp.gain.exponentialRampToValueAtTime(.0001, t + duration);
    stereo.pan.value = pan;
    oscillator.connect(amp).connect(stereo).connect(this.master);
    oscillator.start(t); oscillator.stop(t + duration + .01);
    oscillator.onended = () => { oscillator.disconnect(); amp.disconnect(); stereo.disconnect(); };
  }

  burst(duration, volume, frequency, pan = 0, filterType = 'bandpass') {
    const ctx = this.ctx, t = ctx.currentTime;
    const source = ctx.createBufferSource(); source.buffer = this.noise;
    const filter = ctx.createBiquadFilter(); filter.type = filterType; filter.frequency.value = frequency; filter.Q.value = .8;
    const amp = ctx.createGain(), stereo = ctx.createStereoPanner(); stereo.pan.value = pan;
    amp.gain.setValueAtTime(volume, t); amp.gain.exponentialRampToValueAtTime(.0001, t + duration);
    source.connect(filter).connect(amp).connect(stereo).connect(this.master);
    source.start(t, Math.random() * .8); source.stop(t + duration);
    source.onended = () => { source.disconnect(); filter.disconnect(); amp.disconnect(); stereo.disconnect(); };
  }

  sound(type, position, camera) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    let pan = 0, attenuation = 1;
    if (position && camera) {
      this.local.copy(position).applyMatrix4(camera.matrixWorldInverse);
      const distance = this.local.length();
      pan = Math.max(-.95, Math.min(.95, this.local.x / Math.max(1, Math.hypot(this.local.x, this.local.z))));
      attenuation = Math.max(.04, Math.min(1, 120 / Math.max(70, distance)));
    }
    const t = this.ctx.currentTime;
    if (type === 'impact' && t - this.lastImpact < .055) return;
    if (type === 'impact') this.lastImpact = t;
    this.events++;this.eventCounts[type]=(this.eventCounts[type]||0)+1;
    const tone = (a,b,d,v,w='sine',delay=0) => this.tone(a,b,d,v*attenuation,w,pan,delay);
    const noise = (d,v,f,kind='bandpass') => this.burst(d,v*attenuation,f,pan,kind);
    switch (type) {
      case 'fire':
        pan = (this.shotSide *= -1) * .22;
        tone(155,42,.16,.5,'triangle');
        tone(1550,220,.11,.23,'sawtooth');
        tone(2800,600,.045,.08);
        noise(.085,.85,2300); break;
      case 'countdown':tone(520,520,.12,.22);break;
      case 'race-go':tone(1046,1568,.42,.3);noise(.2,.35,2000);break;
      case 'race-gate':tone(784,1046,.18,.2);break;
      case 'race-lap':tone(660,880,.2,.25);tone(1046,1318,.3,.22,'sine',.15);break;
      case 'race-finish':tone(523,523,.25,.24);tone(784,784,.25,.24,'sine',.16);tone(1046,1318,.55,.25,'sine',.33);break;
      case 'lock-acquire':tone(820,880,.045,.18,'sine');break;
      case 'lock-hold':tone(1500,1500,.10,.14,'sine');break;
      case 'lock':tone(1250,1250,.12,.32);tone(1750,1750,.22,.32,'sine',.14);break;
      case 'gun-pickup':tone(440,880,.15,.28,'triangle');tone(880,1320,.22,.26,'sine',.12);tone(1760,1760,.16,.18,'sine',.28);break;
      case 'missile':tone(100,45,.4,.5,'triangle');noise(.55,1.15,1500);break;
      case 'rocket':tone(155,55,.18,.35,'sawtooth');noise(.25,.8,2100);break;
      case 'missile-impact':tone(60,21,.7,.9,'triangle');noise(.7,1.6,800,'lowpass');break;
      case 'beam': tone(46,24,.75,.95,'triangle');tone(900,150,.6,.36,'sawtooth');tone(1800,350,.5,.2);noise(.65,1.6,1700);break;
      case 'plasma':
        tone(82,24,.48,.85,'triangle');tone(380,70,.26,.36,'sawtooth');
        tone(2400,260,.19,.25);noise(.3,1.1,850,'lowpass');noise(.1,.7,3300);break;
      case 'plasma-impact':
        tone(66,20,.58,.85,'triangle');tone(1250,130,.27,.22,'sawtooth');
        noise(.55,1.55,1100,'lowpass');noise(.22,.7,2900);break;
      case 'enemy': tone(820,130,.19,.28,'sawtooth'); noise(.16,.6,1200); break;
      case 'impact': tone(380,75,.085,.2,'triangle'); noise(.12,.65,3200); break;
      case 'shield': tone(1300,220,.28,.27,'sine'); tone(1630,310,.2,.12); noise(.18,.65,2500); break;
      case 'hit': tone(115,27,.35,.55,'triangle'); noise(.35,1.15,950,'lowpass'); tone(310,58,.16,.15,'square'); break;
      case 'kill': tone(72,19,.9,.7,'triangle'); noise(.85,2.0,650,'lowpass'); noise(.25,1,2200); break;
      case 'pickup': tone(523,660,.16,.22); tone(784,1046,.28,.22,'sine',.1); break;
      case 'pulse': tone(45,250,.65,.6); noise(.8,1.2,1100); tone(1200,70,.5,.14); break;
      case 'reload': tone(140,1100,.65,.12,'triangle'); noise(.4,.25,800); break;
      case 'whizz': noise(.24,.9,4700); tone(1800,450,.18,.07); break;
      case 'warning': tone(660,640,.13,.14,'sine'); tone(660,640,.13,.1,'sine',.2); break;
      default: tone(500,900,.12,.17);
    }
  }

  update(state, player, camera, enemies, velocity) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, active = state.mode === 'playing' && this.enabled;
    const smooth = (param, value) => param.setTargetAtTime(value, t, .09);
    const charging=active&&state.beamCharging;
    smooth(this.chargeVoice.bus.gain,charging?.12+state.beamCharge*.35:0);
    smooth(this.chargeVoice.oscillator.frequency,120+(state.beamCharge||0)*750);
    smooth(this.chargeVoice.filter.frequency,600+(state.beamCharge||0)*2300);
    const damage = 1 - state.hull / 100;
    const roughness = state.hull < 40 ? .65 + Math.sin(state.time * 19) * .25 : 1;
    smooth(this.ownEngine.bus.gain, active ? (.12 + state.speed / 1100 + (state.boosting ? .11 : 0)) * roughness : 0);
    smooth(this.ownEngine.oscillator.frequency, 43 + state.speed * .34 - damage * 9);
    smooth(this.ownEngine.filter.frequency, state.boosting ? 1400 : 380 + state.speed * 4);
    const nearest = active ? enemies.filter(e => !e.dead).map(e => ({e, distance:e.mesh.position.distanceTo(player.position)})).filter(x=>x.distance<650).sort((a,b)=>a.distance-b.distance).slice(0,6) : [];
    this.nearby.length = 0;
    this.right.set(1,0,0).applyQuaternion(player.quaternion);
    for (let i = 0; i < this.voices.length; i++) {
      const voice = this.voices[i], contact = nearest[i];
      if (!contact) { smooth(voice.bus.gain,0); continue; }
      const {e,distance} = contact;
      const direction = this.local.copy(e.mesh.position).sub(player.position).normalize();
      const pan = Math.max(-.95,Math.min(.95,direction.dot(this.right)));
      const engineVelocity = new Vector3(0,0,-1).applyQuaternion(e.mesh.quaternion).multiplyScalar(e.speed);
      const closing = velocity.clone().sub(engineVelocity).dot(direction);
      const doppler = Math.max(.7,Math.min(1.5,1 + closing / 500));
      const proximity = Math.pow(Math.max(0,1-distance/650),2);
      smooth(voice.bus.gain, (.45 * proximity) * (e.isBoss ? 1.2 : 1));
      smooth(voice.pan.pan, pan);
      smooth(voice.oscillator.frequency, (e.isBoss ? 38 : 78+i*5) * doppler);
      smooth(voice.filter.frequency, (280 + 1400 * proximity) * doppler);
      this.nearby.push({distance:Math.round(distance),pan:+pan.toFixed(2),gain:+(.45*proximity).toFixed(3)});
    }
    if (active && state.hull < 30 && t - this.lastWarning > 4.5) {
      this.lastWarning = t; this.sound('warning');
    }
  }

  quietEngines() {
    if(!this.ctx)return;const t=this.ctx.currentTime;
    for(const voice of [this.ownEngine,this.chargeVoice,...this.voices]){voice.bus.gain.cancelScheduledValues(t);voice.bus.gain.setTargetAtTime(0,t,.035);}
    this.nearby.length=0;
  }

  status() { return { enabled:this.enabled, context:this.ctx?.state || 'uninitialized', voices:this.voices.length, nearby:this.nearby.map(x=>({...x})), events:this.events,eventCounts:{...this.eventCounts} }; }
}
