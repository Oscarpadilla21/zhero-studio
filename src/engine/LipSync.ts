export interface LipSyncSample {
  volume: number; // 0..1
  vowelForm: number; // -1 = O, 0 = neutral, +1 = A
}

export class LipSyncAnalyzer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private active = false;
  private smoothedVol = 0;
  private smoothedForm = 0.5;

  public isActive(): boolean {
    return this.active;
  }

  public async start(): Promise<void> {
    if (this.active) return;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.65;
    source.connect(this.analyser);
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    this.active = true;
  }

  public stop(): void {
    this.active = false;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.smoothedVol = 0;
  }

  public sample(sensitivity = 2.2): LipSyncSample {
    if (!this.active || !this.analyser || !this.timeData || !this.freqData) {
      return { volume: 0, vowelForm: 0 };
    }
    this.analyser.getByteTimeDomainData(this.timeData);
    this.analyser.getByteFrequencyData(this.freqData);

    // RMS amplitude
    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const v = (this.timeData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    const rawVol = Math.min(1, Math.max(0, (rms - 0.015) * sensitivity * 4.5));
    this.smoothedVol += (rawVol - this.smoothedVol) * 0.45;

    // Rough formant ratio: low-mid (200-700Hz -> 'O') vs mid-high (700-2200Hz -> 'A')
    let lowEnergy = 0;
    let midEnergy = 0;
    for (let i = 3; i <= 10; i++) lowEnergy += this.freqData[i];
    for (let i = 11; i <= 32; i++) midEnergy += this.freqData[i];
    const ratio = (midEnergy + 1) / (lowEnergy + midEnergy + 2);
    const targetForm = Math.max(-1, Math.min(1, (ratio - 0.42) * 3.5));
    this.smoothedForm += (targetForm - this.smoothedForm) * 0.25;

    return {
      volume: this.smoothedVol,
      vowelForm: this.smoothedForm,
    };
  }
}
