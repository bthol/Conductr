"use strict";
class RMSProcessor extends AudioWorkletProcessor {
    logging;
    RMS;
    frames;
    interval;
    active;
    constructor() {
        super();
        this.logging = true;
        this.RMS = 0;
        this.frames = 0;
        this.interval = 4410;
        this.active = true;
        this.port.onmessage = (event) => {
            if (event.data.action === 'deactivate') {
                this.active = false;
                this.port.onmessage = null;
                this.port.close();
            }
        };
    }
    process(inputs, outputs, parameters) {
        if (!this.active) {
            return false;
        }
        this.frames += 128;
        const inputLength = inputs.length;
        if (inputLength > 0 && this.frames >= this.interval) {
            this.frames = 0;
            for (let put = 0; put < inputLength; put++) {
                const input = inputs[put];
                if (input && input.every(item => item instanceof Float32Array)) {
                    let n = 0;
                    let powerSum = 0;
                    for (let channel = 0; channel < input.length; channel++) {
                        const inputChannel = input[channel];
                        if (inputChannel instanceof Float32Array) {
                            n += inputChannel.length;
                            powerSum += inputChannel.reduce((accumulator, value) => { return accumulator + value ** 2; }, 0);
                        }
                    }
                    const RMS = (powerSum / n) ** .5;
                    const logConvert = 10 * Math.log10(RMS);
                    const levels = [0, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -15, -18, -21, -24, -30];
                    let index = 0;
                    for (let i = 0; i < levels.length; i++) {
                        const level = levels[i];
                        if (level !== undefined && logConvert < level) {
                            index = i;
                        }
                    }
                    const out = levels[index];
                    if (out !== undefined && this.logging) {
                        this.RMS = out;
                        this.port.postMessage({ msg: 'RMS', data: out, input: put });
                    }
                }
            }
        }
        return true;
    }
}
registerProcessor("RMS-processor", RMSProcessor);
