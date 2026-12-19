// renderer file/ main process (front-end)

// handles element navigation events
// console.log("linked script");

// DOM elements

// Meters
const meterMaster = document.getElementById('meter-master'); // master levels
const meterFX = document.getElementById('meter-FX'); // FX levels
const meter1 = document.getElementById('meter-1'); // 1st section
const meter2 = document.getElementById('meter-2'); // 2nd section
const meter3 = document.getElementById('meter-3'); // 3rd section

// Player Controls
const breakerBtn: HTMLElement | null = document.getElementById('breaker');
const playBtn: HTMLElement | null = document.getElementById('play-btn');
const stopBtn: HTMLElement | null = document.getElementById('stop-btn');

const masterGain = document.getElementById('master-gain') as HTMLInputElement; // Master Gain out
const masterTempo = document.getElementById('master-tempo') as HTMLInputElement; // Tempo = Beats per Minute
const masterMeasure = document.getElementById('master-beat-per-measure') as HTMLInputElement; // Time Signature = Beats per Measure
const rootFreq = document.getElementById('root-frequency') as HTMLInputElement;

// FX

// Main controls
const DryWetFX = document.getElementById('dry-wet-fx') as HTMLInputElement;
const seqDelta = document.getElementById('circuit-delta') as HTMLInputElement; // Rate of Change for sequencer

// EQ
const EQBandControl1 = document.getElementById('eq-band-1') as HTMLInputElement;
const EQBandControl2 = document.getElementById('eq-band-2') as HTMLInputElement;
const EQBandControl3 = document.getElementById('eq-band-3') as HTMLInputElement;
const EQCutoffControl1 = document.getElementById('eq-cutoff-1') as HTMLInputElement;
const EQCutoffControl2 = document.getElementById('eq-cutoff-2') as HTMLInputElement;
const EQQControl = document.getElementById('eq-Q-control') as HTMLInputElement;

// DDL
const DDLDryControl = document.getElementById('delay-dry') as HTMLInputElement;
const DDLWetControl = document.getElementById('delay-wet') as HTMLInputElement;
const DDLFeedControl = document.getElementById('delay-feed') as HTMLInputElement;
const DDLTimeControl = document.getElementById('delay-time') as HTMLInputElement;

// FM
const fmRatioControl = document.getElementById('ratio-fm-fx') as HTMLInputElement;
const fmDepthControl = document.getElementById('depth-fm-fx') as HTMLInputElement;
const fmLFOFreqControl = document.getElementById('lfo-freq-fm-fx') as HTMLInputElement;
const fmLFOAmpControl = document.getElementById('lfo-amp-fm-fx') as HTMLInputElement;

// AM
const amRatioControl = document.getElementById('ratio-am-fx') as HTMLInputElement;
const amDepthControl = document.getElementById('depth-am-fx') as HTMLInputElement;
const amLFOFreqControl = document.getElementById('lfo-freq-am-fx') as HTMLInputElement;
const amLFOAmpControl = document.getElementById('lfo-amp-am-fx') as HTMLInputElement;

// Conductor

// Vertical Plane
const FPControl = document.getElementById('forte-piano') as HTMLInputElement; // Master Gain in
const DMControl = document.getElementById('drive-multiplier') as HTMLInputElement; // Master Drive

// Horizontal Plane
const EControl = document.getElementById('expressivity') as HTMLInputElement; // Envelope Magnitude control
const SControl = document.getElementById('staccato') as HTMLInputElement; // ARS dynamic control: attack
const LControl = document.getElementById('legato') as HTMLInputElement; // ARS dynamic control: release
const TControl = document.getElementById('tenuto') as HTMLInputElement; // ARS dynamic control: sustain

// Saggital Plane
const CControl = document.getElementById('creciendo') as HTMLInputElement; // intensity control
const VControl = document.getElementById('variability') as HTMLInputElement; // increases range of variability engine

// Circuit

// wire 1
const seq1: HTMLElement | null = document.getElementById('seq1');

// wire 2
const seq2: HTMLElement | null = document.getElementById('seq2');

// wire 3
const seq3: HTMLElement | null = document.getElementById('seq3');

// Orchestra

// 1st Section
const osc1: HTMLElement | null = document.getElementById('osc1');

// 2nd Section
const osc2: HTMLElement | null = document.getElementById('osc2');

// 3rd Section
const osc3: HTMLElement | null = document.getElementById('osc3');


// knob element list
const knobs: NodeListOf<HTMLElement> = document.querySelectorAll('.knob-container');


// create audio context
const options: Object = {'sampleRate': 44100.0, 'latencyHint': 'playback'}; // interactive, playback, balanced, buffer size floats
const audioContext: AudioContext = new AudioContext(options);

// declare contant features
const meterLevels: Array<number> = [0, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -15, -18, -21, -24, -30];
const targetPeak = 1.0; // peak normalize to this gain level
const upperEnergyThreshhold: number = 0.15; // maximum waveform energy, one and a half of a tenth
const lowerEnergyThreshhold: number = 0.025; // minimum waveform energy, quarter of a tenth

// Preset structures
let macros: { [key: string]: any} = {}; // stores the parameters for each macro from user parameters
let FXdata: { [key: string]: any} = {}; // stores the parameters for FX controls
let oscillators: { [key: string]: any } = {}; // stores parameters for each oscillator from user parameters
let sequencers: { [key: string]: any } = {}; // stores parameters for each sequencer from user parameters

// Playback structures
let voices: Array<OscillatorNode> = []; // stores voices generated with oscillator parameters
let mods: Array<OscillatorNode> = []; // stores modulation sources to stop on breakdown
let sequences: {[key:string]: ReturnType<typeof setTimeout> } = {}; // stores cache for sequencer schedule caches
let sequencesGain: Array<GainNode> = []; // stores gain node for sequence for cancelling schdeuled transients
let analysis: {[key: string]: Array<AnalyserNode>} = {}; // first index = oscillator or sequencer, second index = analyzer node for that oscillator
let audioWorkletNodes: Array<AudioWorkletNode> = [];

// Status Booleans
let playback: boolean = false; // stores the program run state (run: true, off: false)
let macrosInitialized: boolean = false; // boolean for testing initialization status
let oscillatorsInitialized: boolean = false; // boolean for testing initialization status
let sequencersInitialized: boolean = false; // boolean for testing initialization status
let FXInitialized: boolean = false; // boolean for testing initialization status
let analysisInitialized: boolean = false; // boolean for testing initialization status

// GUI functions
function renderLeveler(stages:number, levels:number, container:Element): void {
    // clear previous elements
    container.innerHTML = '';
    // create new elements
    for (let s = 1; s < stages + 1; s++) {
        const stage: HTMLDivElement = document.createElement('div');
        stage.setAttribute('class', `leveler-stage-style stage-${s}`);
        for (let l = 0; l < levels; l++) {
            const level: HTMLDivElement = document.createElement('div');
            stage.appendChild(level);
        }
        if (stage.firstElementChild) {
            stage.firstElementChild.setAttribute('class', 'level-style');
        }
        container.appendChild(stage);
    }
};

function renderMeterLevel(level: number, root: HTMLElement | null, selector: string): void {
    if (root) {
        const container: HTMLElement | null = root.querySelector(`.${selector}`);
        if (container) {
            // remove old level
            container.querySelector('.on')?.classList.remove('on');
            // get new level
            const NodeList: NodeListOf<HTMLElement> = container.querySelectorAll('.gradation');
            let index: number = 0;
            for (let i = 0; i < meterLevels.length; i++) {
                const compare: number | undefined = meterLevels[i];
                if (compare && compare === level) {
                    index = i;
                    break;
                }
            }
            const node: HTMLElement | undefined = NodeList[index];
            if (node) {
                // add new level
                node.classList.add('on');
            } else {
                console.log('meter level rerender failed due to missing level element');
            }
        } else {
            console.log('meter level rerender failed due to faulty selector');
        }
    } else {
        console.log('meter level rerender failed due to missing root element');
    }
};

// Engines

// Normalization Engine
function normEngine(partials: number, real: Float32Array, imag: Float32Array): PeriodicWave {
    // get peak value
    // from fourier coefficients
    let maxPeak: number = 0;
    // handle first coefficients (DC offset)
    const r: number | undefined = real[0];
    const i: number | undefined = imag[0];
    // controls fallback to defualt Web Audio API normalization
    let fallback: boolean = false;
    if (r !== undefined && i !== undefined) {
        maxPeak += Math.sqrt(r**2 + i**2);
        for (let p = 1; p < partials; p++) {
            // use pythogorean formula to calculate amplitude of each partial
            const r: number | undefined = real[p];
            const i: number | undefined = imag[p];
            if (r !== undefined && i !== undefined) {
                const amp: number = 2*Math.sqrt(r**2 + i**2);
                maxPeak += amp; // accumulate component amplitude
            } else {
                fallback = true;
                break;
            }
        }
        
        // normalize to target peak value
        const scalingFactor = targetPeak / maxPeak;
        const normReal: Float32Array = new Float32Array(partials); // real coefficients
        const normImag: Float32Array = new Float32Array(partials); // imaginary coefficients
        for (let i = 0; i < real.length; i++) {
            let rea: number | undefined = real[i];
            let ima: number | undefined = imag[i];
            if (rea !== undefined && ima !== undefined) {
                normReal[i] = rea * scalingFactor;
                normImag[i] = ima * scalingFactor;
            } else {
                fallback = true;
                break;
            }
        }
        
        // collect component amplitudes from normalized fourier coefficients
        let componentAmps: Float32Array<ArrayBuffer> = new Float32Array(partials);
        for (let c = 0; c < real.length; c++) {
            const r: number | undefined = normReal[c];
            const i: number | undefined = normImag[c];
            if (r !== undefined && i !== undefined) {
                // calculate component amplitude
                const amp: number = 2*Math.sqrt(r**2 + i**2);
                // add component amplitude to array
                componentAmps[c] = amp;
            }
        }

        // calculate average energy in one waveform cycle
        const E: number = meanSquare(componentAmps) * partials;
        const EFactor: number = E > upperEnergyThreshhold ? upperEnergyThreshhold / E : E < lowerEnergyThreshhold ? lowerEnergyThreshhold / E: 1;
        // console.log(`E: ${E}, factor: ${EFactor}, min: ${lowerEnergyThreshhold}, max: ${upperEnergyThreshhold}`);
        const realE: Float32Array = new Float32Array(partials); // real coefficients
        const imagE: Float32Array = new Float32Array(partials); // imaginary coefficients
        for (let c = 0; c < real.length; c++) {
            const r: number | undefined = normReal[c];
            const i: number | undefined = normImag[c];
            if (i !== undefined && r !== undefined) {
                realE[c] = r*EFactor;
                imagE[c] = i*EFactor;
            }
        }

        // use waveform data to create custom waveform
        if (!fallback) {
            // use custom normalization
            // console.log('custom normalization implemented');
            return audioContext.createPeriodicWave(realE, imagE, {disableNormalization: true});
        }
    } else {
        fallback = true;
    }
    
    // use waveform data to create custom waveform
    if (fallback) {
        // fallback to default normalization
        console.log('fell back to default normalization');
        return audioContext.createPeriodicWave(real, imag);
    }

    // use partial data to create custom waveform
    return audioContext.createPeriodicWave(real, imag);
};

// Variability Engine
function varyEngine(gain: number, ratio: number) {
    // GAIN
    // logarithmic distribution of gain levels
    // ranges: 0 - 99 => 0/100 - 99/100 => 0 - +inf or lim1 => 0 - 1
    // FortePiano distributes levels below its percentage value within 0 - 99 range
    // makeup distributes levels below its value within 0 - 1 range
    // as frequency increases, gain variation increases; stable bass and dynamic trebble
    // with a variance of 2 (not accounting for factor) = minimum
    //  - 100 hz has max possible of 0.01
    //  - 1,000 hz has max possible of 0.1
    //  - 10,000 hz has max possible of 1
    //  - 20,000 hz has max possible of 2
    // with a variance of 4 (not accounting for factor) = default
    //  - 100 hz has max possible of 0.02
    //  - 1,000 hz has max possible of 0.2
    //  - 10,000 hz has max possible of 2
    //  - 20,000 hz has max possible of 4
    // with a variance of 10 (not accounting for factor) = maximum
    //  - 100 hz has max possible of 0.05
    //  - 1,000 hz has max possible of 0.5
    //  - 10,000 hz has max possible of 5
    //  - 20,000 hz has max possible of 10
    
    // FREQUENCY
    // uses same v value for frequency variation

    // random ammount of possible variance applied, adjusted by frequency
    // each property has a factor of variation, which when all are summed euqals 1
    const freq: number = macros['RootFreq'] * ratio; // root frequency * ratio to root
    const v: number = (macros['variance'] * (freq / 20000)); // maximum possible variation
    
    // variation factors
    const gainFactor: number = .25; // 4:1  variation to gain
    const freqFactor: number = .5; // 2:1  variation to frequency
    const stereoFactor: number = .15 // 20:3 variation to stereo
    const timbFactor: number = .1; // 10:1 variation to timbre (partial phase shift)

    // variation values
    const gainV: number = Math.random() * v*gainFactor; // variation ammount for gain
    const freqV: number = Math.random() * v*freqFactor; // variation ammount for frequency
    const stereoV: number = Math.random() * v*stereoFactor; // variation ammount for stereo
    const timbreV: number = Math.random() * v*timbFactor; // variation ammount for timbre

    // gain calculation
    // const xAty1: number = 99; // x input which produces y = 1
    // const curve: number = gain === 0 ? 0 : (-Math.log10(-(gain/100) + 1)/2)*xAty1 - gainV; // put on logarithmic curve with output interval [0, 1]
    const curve: number = gain === 0 || gain/100 < gainV**2 ? 0 : (gain/100)**2 - gainV**2; // apply an exponential curve to gain inputs
    const gainCalc: number = macros['FortePiano'] / 4 * curve; // scale curve: divide scalar by maximum scalar value to prevent overscaling
    
    // frequency variation
    const freqCalc: number = freq - (Math.abs(freq - 20)/15 * freqV); // frequency variation increases as frequency increases

    // tambral variation
    // e^i*phi = cos(phi) + i*sin(phi)
    const phi: number = (45 + timbreV * 30) * Math.PI/180; // 45 - 91 deg => radians
    const phaze: number = Math.pow(Math.E, phi); // (vertical phaze; k-phase; k-scalar) stereo varation => % max degrees => radian phaze shift
    
    // stereo varation
    // unimplimented due to mono setup

    return { gainCalc: gainCalc, freqCalc: freqCalc, phi: phi, phaze: phaze, timbFactor: timbFactor };
};

// waveshaper functions
function meanSquare(data: Float32Array<ArrayBuffer>): number {
    // mean square of data represents average energy of waveform
    const ms: number = data.reduce((accumulator:number, value:number) => {return accumulator + value**2}, 0);
    return ms / data.length;
};

function linear(): Float32Array<ArrayBuffer> {
    // line from -1 to 1
    const n_samples: number = 44100;
    const line: Float32Array<ArrayBuffer> = new Float32Array(n_samples);
    const incriment: number = 2/n_samples;
    let y: number = -1;
    for (let x = 0; x < n_samples; x++) {
        line[x] = y;
        y += incriment;
    }
    line[n_samples/2] = 0; // ensure middle value is correct
    line[n_samples - 1] = 1; // ensure end value is correct
    return line;
};

function logistic(drive = 1): Float32Array<ArrayBuffer> {
    // generates curve for waveshaper

    // Standard Logistic Function: Soft-clipping Sigmoid curve
    const k = typeof drive === 'number' ? drive > 1 ? drive : 1 : 1; // slope/drive
    const L: number = 1; // Capacity/ Supremum
    const x0: number = 0; // inflection point

    const n_samples: number = 44100;
    const curve: Float32Array<ArrayBuffer> = new Float32Array(n_samples);
    for (let n = 1; n <= n_samples; n++) {
        // Map array index to an input domain of [-1, 1]
        const x = ((n * 2) / n_samples) - 1;
        
        // calculate output from input into logistic function
        const output: number = L / ( Math.E**( -k * ( x - x0 ) ));

        // clamp output values at ouput range [-1, 1]
        curve[n] = output < 1 ? output > -1 ? output : -1 : 1;
    }

    // ensure start and end values are correct
    curve[0] = 0; // start
    curve[n_samples - 1] = 1; // end

    // return curve
    return curve;
};

function serpentine(drive = 1): Float32Array<ArrayBuffer> {
    // generates curve for waveshaper
    
    // Standard Logistic Function: Soft-clipping Sigmoid curve
    const k = typeof drive === 'number' ? drive > 1 ? drive : 1 : 1; // slope/drive

    const n_samples: number = 44100;
    const curve: Float32Array<ArrayBuffer> = new Float32Array(n_samples);
    for (let n = 1; n <= n_samples; n++) {
        // Map array index to an input domain of [-1, 1]
        const x = ((n * 2) / n_samples) - 1;
        
        // calculate output from input into serpentine function * k
        const output: number = (4*x / Math.sqrt(4*x**2 + 1)) * k;

        // clamp output values at ouput range [-1, 1]
        curve[n] = output < 1 ? output > -1 ? output : -1 : 1;
    }

    // ensure start and end values are correct
    curve[0] = 0; // start
    curve[n_samples - 1] = 1; // end

    // return curve
    return curve;
};

function gompertz(drive = 1): Float32Array<ArrayBuffer> {
    // generates curve for waveshaper

    // Standard Logistic Function: Soft-clipping Sigmoid curve
    const c = typeof drive === 'number' ? drive > 1 ? drive : 1 : 1; // slope/drive

    const n_samples: number = 44100;
    const curve: Float32Array<ArrayBuffer> = new Float32Array(n_samples);
    for (let n = 1; n <= n_samples; n++) {
        // Map array index to an input domain of [-1, 1]
        const x = ((n * 2) / n_samples) - 1;
        
        // calculate output from input into gompertz function adjusted with a linear normalization transform
        // gompertz time series function: G(t) = e^(-e^(-t))
        // gompertz with parameters: G(t) = a*e^(-b*e^(-c*t)), a = asymptotic maximum, b = horizontal displacement, c = vertical scalar (growth rate)
        // linear normalization transform: f(x) = 2 * (H(x) - H(xmin))/(H(xmax) - H(xmin)) - 1
        const numerator: number = Math.E**( -(Math.E**(-c * x)) ) - Math.E**(-(Math.E**c));
        const denominator: number = Math.E**(-(Math.E**(-c))) - Math.E**(-(Math.E**c));
        const output: number = numerator/denominator * 2 - 1;

        // clamp output values at ouput range [-1, 1]
        curve[n] = output < 1 ? output > -1 ? output : -1 : 1;
    }

    // ensure start and end values are correct
    curve[0] = 0; // start
    curve[n_samples - 1] = 1; // end

    // return curve
    return curve;
};

// custom processor import function
async function getProcessorModules(): Promise<void> {
    // collects all processor scripts by adding their modules to the global audio context
    // runs on initial setup
    await audioContext.audioWorklet.addModule('./build/scripts/processors/clamp-processor.js');
    await audioContext.audioWorklet.addModule('./build/scripts/processors/peak-processor.js');
    await audioContext.audioWorklet.addModule('./build/scripts/processors/RMS-processor.js');
    await audioContext.audioWorklet.addModule('./build/scripts/processors/LUFS-processor.js');
};

// Multi-thread Audio Processor Setup functions

// clamp procesor eliminates audio peaking over 0 dB at the sample level
function clamp(input: AudioNode): AudioWorkletNode {

    // create processor node
    const processor = new AudioWorkletNode(audioContext, 'clamp-processor');
    audioWorkletNodes.push(processor); // push to global structure for later deactivation

    // setup worklet dev logs
    // processor.port.onmessage = (event) => {
    //     console.log('clamp-processor thread: ', event.data);
    // };

    // connect input node to processor node
    input.connect(processor);

    // return worklet node for further routing
    return processor;
};

// Peak processor measures the peak level over a 128 sample window
function peakLevel(input: AnalyserNode, root: HTMLElement | null, selector: string): void {
    // prevent function on null root
    if (root) {
        // create processor node
        const processor = new AudioWorkletNode(audioContext, 'peak-processor');
        // processor.channelCountMode = 'explicit'; // use channel count
        // processor.channelInterpretation = 'speakers'; // each channel is a different array
        // processor.channelCount = 2; // 2 stereo channels
        audioWorkletNodes.push(processor); // push to global structure for later deactivation
    
        // setup worklet dev logs
        processor.port.onmessage = (event) => {
            // use data here
            // console.log('peak-processor thread: ', event.data);
            // render GUI state with data
            renderMeterLevel(event.data.data, root, selector);
        };
    
        // connect input nodes to processor node
        input.connect(processor);
    } else {
        console.log('peak meter setup failed because root element not found');
    }
};

// RMS processor measures the root mean square level over a 128 sample window
function RMSLevel(input: AnalyserNode, root: HTMLElement | null, selector: string): void {
    // prevent function on null root
    if (root) {
        // create processor node
        const processor = new AudioWorkletNode(audioContext, 'RMS-processor');
        // processor.channelCountMode = 'explicit'; // use channel count
        // processor.channelInterpretation = 'speakers'; // each channel is a different array
        // processor.channelCount = 2; // 2 stereo channels
        audioWorkletNodes.push(processor); // push to global structure for later deactivation

        // setup worklet dev logs
        processor.port.onmessage = (event) => {
            // use data here
            // console.log('RMS-processor thread: ', event.data);
            // render GUI state with data
            renderMeterLevel(event.data.data, root, selector);
        };

        // connect input nodes to processor node
        input.connect(processor);
    } else {
        console.log('RMS meter setup failed because root element not found');
    }
}

// LUFS procesor measures Loudness Units relative to Full Scale over a 128 sample window
function LUFSLevel(input: AnalyserNode, root: HTMLElement | null, selector: string): void {
    // prevent function on null root
    if (root) {
        // create processor node
        const processor = new AudioWorkletNode(audioContext, 'LUFS-processor');
        // processor.channelCountMode = 'explicit'; // use channel count
        // processor.channelInterpretation = 'speakers'; // each channel is a different array
        // processor.channelCount = 2; // 2 stereo channels
        audioWorkletNodes.push(processor); // push to global structure for later deactivation

        // setup worklet dev logs
        processor.port.onmessage = (event) => {
            // use data here
            // console.log('LUFS-processor thread: ', event.data);
            // render GUI state with data
            renderMeterLevel(event.data.data, root, selector);
        };

        // connect input nodes to processor node
        input.connect(processor);
    } else {
        console.log('LUFS meter setup failed because root element not found');
    }
};

// Main Thread Analysis

// // calculates peak level
// function peakMain(data: Float32Array<ArrayBuffer>): number {
//     let peak: number = 0;
//     for (let i = 0; i < data.length; i++) {
//         const datum: number | undefined = data[i];
//         if (typeof datum === 'number') {
//             const absValue = Math.abs(datum);
//             if (absValue > peak) {
//                 peak = absValue;
//             }
//         }
//     }
//     return peak;
// };

// // setup peak level analysis on node
// function analyzePeakMain(node: AnalyserNode | undefined): void {
//     // performs real-time analysis on peak value of data stream from analyser node
//     if (node) {
        
//         const bufferSize: number = 128; // number of samples per second
//         node.fftSize = bufferSize;
//         node.maxDecibels = 6; // measure up to +6 dB to detect peaks over 0 dB
//         node.minDecibels = -200; // measure down to ensure detection of dynamic behavior
//         let data: Float32Array<ArrayBuffer> = new Float32Array(bufferSize);
    
//         // console.log(audioContext.state); // should be "running"
//         // console.log(node); // should not be undefined + have updated properties

//         let debounce: ReturnType<typeof setTimeout>;
//         function loop(currentTime: number) {
//             if (node) {
//                 clearTimeout(debounce);
//                 debounce = setTimeout(() => {
//                     // cleanup timeout
//                     clearTimeout(debounce);
//                     // get data
//                     node.getFloatTimeDomainData(data);
//                     // calculate peak from data
//                     const peakVal: number = peakMain(data);

//                     // console.log(data);
//                     console.log(peakVal);

//                     requestAnimationFrame(loop);
//                 }, 1000)
//             }
//         };
    
//         loop(audioContext.currentTime);

//     }
// };

// // setup general analysis on node
// function analyze(node: AnalyserNode | undefined): void {
//     // performs real-time analysis on analyser node
//     // gets:
//     //  - peak value

//     if (node) {
        
//         const bufferSize: number = 128; // number of samples per second
//         node.fftSize = bufferSize;
//         node.maxDecibels = 6; // measure up to +6 dB to detect peaks over 0 dB
//         node.minDecibels = -200; // measure down to ensure detection of dynamic behavior
//         let data: Float32Array<ArrayBuffer> = new Float32Array(bufferSize);
    
//         // console.log(audioContext.state); // should be "running"
//         // console.log(node); // should not be undefined + have updated properties

//         let debounce: ReturnType<typeof setTimeout>;
//         function loop(currentTime: number) {
//             if (node) {
//                 clearTimeout(debounce);
//                 debounce = setTimeout(() => {
//                     // cleanup timeout
//                     clearTimeout(debounce);
//                     // get data
//                     node.getFloatTimeDomainData(data);
//                     // calculate peak from data
//                     const peakVal: number = peakMain(data);

//                     // console.log(data);
//                     // console.log(peakVal);

//                     requestAnimationFrame(loop);
//                 }, 1000)
//             }
//         };
    
//         loop(audioContext.currentTime);

//     }
// };

// Data Handling Functions

// data initialization
function initMacros(): void {
    // model

    // player control macros
    macros['master'] = 1; // 0 - 1
    macros['RootFreq'] = 220; // 80 - 2500 hz
    macros['delta'] = 1; // .02 - 2
    macros['tempo'] = 128; // 1 - 200
    macros['beatsPerMeasure'] = 4; // 1 - 100

    // Conductor Macros
    macros['FortePiano'] = 4; // 0 - 4, 1 is null
    macros['driveMult'] = 1; // .1 - 3, 1 is null
    macros['creciendo'] = 0; // 0 - 2
    macros['variance'] = 2; // 1 - 10

    // ARS Envelope macros
    macros['expressivity'] = 0; // -1 - 1
    macros['Attack'] = 3; // 1 - 10
    macros['Release'] = 10; // 1 - 10
    macros['Sustain'] = 3.5; // 1 - 10
    
    // display

    if (masterGain && rootFreq && seqDelta && masterTempo && masterMeasure && DMControl && FPControl && EControl && CControl && VControl && SControl && LControl && TControl) { // test element integrity
        masterGain.value = '100'; // 0 - 100
        rootFreq.value = '220'; // 80 - 2500 hz
        seqDelta.value = '0'; // -50 - 50
        masterTempo.value = '128'; // 1 - 200
        masterMeasure.value = '4'; // 1 - 100

        DMControl.value = '0'; // -10 - 30
        FPControl.value = '30'; // -10 - 30
        CControl.value = '0'; // -10 - 10
        VControl.value = '2'; // 1 - 10

        // ARS Envelope macros
        EControl.value = '0'; // -10 - 10
        SControl.value = '10'; // 10 - 100
        LControl.value = '50'; // 10 - 100
        TControl.value = '50'; // 10 - 100

    } else {
        console.error('macro display failed during initialization');
    }
    
    // update status
    macrosInitialized = true;
};

function initFX(): void {
    // model
    FXdata['DryWet'] = 0; // 0 - 2: 0 = 100% dry, 1 = 50/50, 2 = 100% wet
    FXdata['EQ'] = {
        'b1': 1,    // 0 - 1
        'b2': .75,  // 0 - 1
        'b3': .63,  // 0 - 1
        'c1': 500,  // hertz, 100 - 20000
        'c2': 3000, // hertz, 100 - 20000
        'Q': .1,    // .1 - 10
    };
    FXdata['DDL'] = {
        'dry': 1,       // 0 - 1
        'wet': 0,       // 0 - 1
        'feed': .5,    // .01 - .80 (loss per feedback)
        'time': .3,     // .001 - 3 (seconds)
    };
    FXdata['FM'] = {
        'ratio': 2,         // 1 - 100
        'depth': 0,         // 0 - 100
        'LFOFreq': 5,      // 1 - 100
        'LFOAmp': 0,        // 0 - 100
    };
    FXdata['AM'] = {
        'ratio': 1,         // 1 - 100
        'depth': 0,         // 0 - 100
        'LFOFreq': 10,      // 1 - 100
        'LFOAmp': 0,        // 0 - 100
    };

    // display
    if (DryWetFX && EQBandControl1 && EQBandControl2 && EQBandControl3 && EQCutoffControl1 && EQCutoffControl2 && EQQControl && DDLDryControl && DDLWetControl && DDLFeedControl && DDLTimeControl && fmRatioControl && fmDepthControl && fmLFOFreqControl && fmLFOAmpControl && amRatioControl && amDepthControl && amLFOFreqControl && amLFOAmpControl) {
        // main controls
        DryWetFX.value = '0'; // -50 - 50
        // EQ
        EQBandControl1.value = '100'; // 1 - 100
        EQBandControl2.value = '75'; // 1 - 100
        EQBandControl3.value = '63'; // 1 - 100
        EQCutoffControl1.value = '500'; // 100 - 20000
        EQCutoffControl2.value = '3000'; // 100 - 20000
        EQQControl.value = '1'; // 1 - 100
        // DDL
        DDLDryControl.value = '100'; // 0 - 100
        DDLWetControl.value = '0'; // 0 - 100
        DDLFeedControl.value = '50'; // 1 - 80
        DDLTimeControl.value = '300'; // 5 - 3000 milliseconds

        // FM
        fmRatioControl.value = '2'; // 1 - 100
        fmDepthControl.value = '0'; // 0 - 100
        fmLFOFreqControl.value = '5'; // 1 - 100
        fmLFOAmpControl.value = '0'; // 0 - 100
    
        // AM
        amRatioControl.value = '1'; // 1 - 100
        amDepthControl.value = '0'; // 0 - 100
        amLFOFreqControl.value = '5'; // 1 - 100
        amLFOAmpControl.value = '0'; // 0 - 100

    } else {
        console.error('FX parameter not found during initialization');
    }
    
    // update status
    FXInitialized = true;
};

function initOscillators(): void {
    const oscsNodeList: NodeListOf<Element> = document.querySelectorAll('.oscs');
    
    // Model parameters
    const gain: number = 0.244089621695242;
    const ratio: number = 1.000; // 1.000 - 2.000, 0.001 ratio to root frequency
    const detune: number = -3;
    const partials: number = 256;
    
    let count: number = 0;
    for (const osc of oscsNodeList) {
        count += 1;
        
        // Model
        // oscillators = {}; // ensure empty structure
        // Generate a unique string
        const unique: string | undefined = crypto.randomUUID().split('-')[0];
        if (typeof unique === 'string') {
            
            // create Oscillator ID with unique string
            const ID: string = `${count}-${unique}`;

            // apply ID to HTML element
            osc.id = ID; // prepend osc count to unique ID string

            // get values from VARIABILITY ENGINE
            const {gainCalc, freqCalc, phi, phaze, timbFactor} = varyEngine(gain, ratio);

            // generate default waveform
            const real: Float32Array = new Float32Array(partials); // real coefficients
            const imag: Float32Array = new Float32Array(partials); // imaginary coefficients
            let waveform: PeriodicWave; // use coefficients with Inverse Fast Fourier Transform (IFFT) to generate complex waveform

            // generate partials for default wave
            for (let n = 1; n < partials + 1; n++) {
                if (n % 2 !== 0) {
                    // Triangle wave uses only odd harmonics
                    // Formula: (8 / (pi^2)) * ((-1)^((n-1)/2) / n^2)
                    const sign: number = ((n - 1) / 2) % 2 === 0 ? 1 : -1;
                    const partial: number = (8 / Math.pow(Math.PI, 2)) * (sign / Math.pow(n, 2)); // weights for cos component
                    const timbCalc: number = (Math.random() * (macros['variance'] / 10) * timbFactor) * sign; // timbral variation (amp and phase change per partial; partial non-linearity): 0 - .09
                    // const out: number = partial * phaze + timbCalc;
                    const out: number = partial + timbCalc;
                    imag[n] = out;
                } else {
                    // Even harmonics are zero
                    imag[n] = 0;
                }
                // Cosine terms are zero
                real[n] = 0;
            }

            // DC offset (horizontal phaze)
            // automatically set to 0 by setPeriodicWave method
            real[0] = 0;
            imag[0] = 0;

            // Normalize waveform
            waveform = normEngine(partials, real, imag);

            // structure
            oscillators[ID] = {
                'gain':gainCalc, // 0 - 1
                'drive':0, // 0 - 10, 0 = bypass
                'driveCharacter':'Serpentine', // option value string
                'oscVoices':3, // 1 - 4
                'freq':freqCalc, // 20 - 20,000
                'detune':detune, // -24 - 24
                'waveform':waveform, // periodic waveform
                'waveType':'triangle', // wave type string
                'wavePartials':partials, // wave partials
                'meterID':`meter-${count}`,
            };

        } else {
            console.error('Oscillator ID generation failed during initialization');
        }

        // Display
        
        // oscillator elements
        const oscGain: HTMLInputElement | null = osc.querySelector('.amplitude');
        const oscDriv: HTMLInputElement | null = osc.querySelector('.drive');
        const oscDrCh: HTMLInputElement | null = osc.querySelector('.drive-character');
        const oscVoic: HTMLInputElement | null = osc.querySelector('.voices');
        const oscFreq: HTMLInputElement | null = osc.querySelector('.frequency');
        const oscDetu: HTMLInputElement | null = osc.querySelector('.detune');
        const oscPart: HTMLInputElement | null = osc.querySelector('.partials');
        const oscType: HTMLInputElement | null = osc.querySelector('.type');

        // test oscilator element integrity + OSC ID
        if (oscGain && oscDriv && oscDrCh && oscVoic && oscFreq && oscDetu && oscPart && oscType) {
            
            // set Oscillator parameters
            oscGain.value = '50'; // 0 - 99
            oscDriv.value = '0'; // 0 - 100, 0 == bypass
            oscDrCh.value = 'Serpentine'; // gusto flavor
            oscVoic.value = '2'; // 0 - 3, data adds 1 (plurals are additional voices to a first voice)
            oscType.value = 'triangle';
            oscPart.value = `${partials}`; // 4 - 4096
            oscFreq.value = `${ratio}`; // 1 - 2, 0.001 step
            oscDetu.value = `${detune}`; // -24 - 24
        } else {
            console.error('parameter elements not found during initialization');
        }
    }

    // update status
    oscillatorsInitialized = true;
};

function initSequencers(): void {
    const seqNodeList: NodeListOf<Element> = document.querySelectorAll('.seqs');
    let count: number = 0;
    for (const seq of seqNodeList) {
        // Model
        count += 1;

        // Generate a unique Sequencer ID
        const unique: string | undefined = crypto.randomUUID().split('-')[0];
        if (typeof unique === 'string') {

            // create Oscillator ID with unique string
            const ID: string = `${count}-${unique}`;

            // apply ID to HTML element
            seq.id = ID;

            // default model features
            sequencers[ID] = {
                'stages':4,
                'levels':25,
                'seqRate':'1/4',
                'type': 'lowpass',
                'cutoff': 1680,
                'resonance': 1,
                'ampMod':0,
                'filtMod':0,
                'freqMod':0,
                'ampLvls':[0, 0, 0, 0],
                'filtLvls':[0, 0, 0, 0],
                'freqLvls':[0, 0, 0, 0],
            };
        } else {
            console.error('Sequencer ID generation failed during initialization');
        }
        
        // Display

        // Sequencer Elements
        const stagesEl: HTMLInputElement | null = seq.querySelector('.stages');
        const levelsEl: HTMLInputElement | null = seq.querySelector('.stage-levels');
        const seqRateEl: HTMLInputElement | null = seq.querySelector('.sequence-rate');
        const filterTypeEL: HTMLInputElement | null = seq.querySelector('.filter-type');
        const filterCutoffEL: HTMLInputElement | null = seq.querySelector('.filter-cutoff');
        const filterResonanceEl: HTMLInputElement | null = seq.querySelector('.filter-resonance');
        const ampModEl: HTMLInputElement | null = seq.querySelector('.amp-mod');
        const filtModEl: HTMLInputElement | null = seq.querySelector('.filt-mod');
        const freqModEl: HTMLInputElement | null = seq.querySelector('.freq-mod');
        const ampSeqLvlsContEl: HTMLElement | null = seq.querySelector('.amp-sequence-leveler-container');
        const filtSeqLvlsContEl: HTMLElement | null = seq.querySelector('.filt-sequence-leveler-container');
        const freqSeqLvlsContEl: HTMLElement | null = seq.querySelector('.freq-sequence-leveler-container');

        if (stagesEl && levelsEl && seqRateEl && filterTypeEL && filterCutoffEL && filterResonanceEl && ampModEl && filtModEl && freqModEl && ampSeqLvlsContEl && filtSeqLvlsContEl && freqSeqLvlsContEl) {
            stagesEl.value = '4';
            levelsEl.value = '25';
            seqRateEl.value = '1/4';
            filterTypeEL.value = 'lowpass';
            filterCutoffEL.value = '1680';
            filterResonanceEl.value = '1';
            ampModEl.value = '0';
            filtModEl.value = '0';
            freqModEl.value = '0';

            const ampList: NodeListOf<Element> = ampSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
            ampList.forEach((stage: Element) => {
                // remove current level
                stage.querySelector('.level-style')?.classList.remove('level-style');
                // add default level
                stage.firstElementChild?.classList.add('level-style');
            });

            const filtList: NodeListOf<Element> = filtSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
            filtList.forEach((stage: Element) => {
                // remove current level
                stage.querySelector('.level-style')?.classList.remove('level-style');
                // add default level
                stage.firstElementChild?.classList.add('level-style');
            });

            const freqList: NodeListOf<Element> = freqSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
            freqList.forEach((stage: Element) => {
                // remove current level
                stage.querySelector('.level-style')?.classList.remove('level-style');
                // add default level
                stage.firstElementChild?.classList.add('level-style');
            });

        } else {
            console.error('Sequencer parameter not found during initialization');
        }
    }

    // update status
    sequencersInitialized = true;
};

function initAnalysis(): void {
    analysis['master'] = [];
    analysis['FX'] = [];

    // update status
    analysisInitialized = true;
};

// data update from user input
function updateMacros(): boolean {
    // collects macro control input data, enforces ranges and adjusts scale on input data, updates marco global variables with sanitized data
    
    if (macrosInitialized && masterGain && rootFreq && seqDelta && masterTempo && masterMeasure && DMControl && FPControl && EControl && CControl && VControl && SControl && LControl && TControl) { // test element integrity

        // Master Gain
        let masterVal: number = Number(masterGain.value);
        // enforce range
        if (masterVal > 100) { // above max
            masterVal = 100;
        } else if (masterVal < 0) { // below min
            masterVal = 0;
        } else if (masterVal % 1 !== 0) { // round + fractions up
            masterVal = Math.ceil(masterVal);
        }
        // convert scale
        macros['master'] = masterVal/100;

        // Root Frequency
        let rootFreqVal: number = Number(rootFreq.value);
        // enforce range
        if (rootFreqVal > 2500) { // above maximum
            rootFreqVal = 2500;
        } else if (rootFreqVal < 80) { // below minimum
            rootFreqVal = 80;
        } else if (rootFreqVal % 1 !== 0) { // round up fractions
            rootFreqVal = Math.ceil(rootFreqVal);
        }
        macros['RootFreq'] = rootFreqVal; // no conversion necessary

        // Sequencer Delta
        let seqDeltaVal: number = Number(seqDelta.value);
        // enforce range
        if (seqDeltaVal > 50) { // above maximum
            seqDeltaVal = 50;
        } else if (seqDeltaVal < -50) { // below minimum
            seqDeltaVal = -50;
        } else if (seqDeltaVal % 1 !== 0) { // round fractions up
            seqDeltaVal = Math.ceil(seqDeltaVal);
        }
        // convert scale
        if (seqDeltaVal === 0) {
            macros['delta'] = 1;
        } else if (seqDeltaVal > 0) {
            macros['delta'] = 1 + seqDeltaVal/50;
        } else if (seqDeltaVal < 0) {
            const product: number =  1 + seqDeltaVal/50;
            if (product === 0) {
                macros['delta'] = 0.2;
            } else {
                macros['delta'] = product;
            }
        }

        // Master Tempo
        let tempoVal: number = Number(masterTempo.value);
        // enforce range
        if (tempoVal > 200) { // above maximum
            tempoVal = 200;
        } else if (tempoVal < 1) { // below minimum
            tempoVal = 1;
        } else if (tempoVal % 1 !== 0) { // round fractions up
            tempoVal = Math.ceil(tempoVal);
        }
        // convert scale
        macros['tempo'] = tempoVal; // no conversion necessary

        // Beats per Measure (Time Signature)
        let measureVal: number = Number(masterMeasure.value);
        // enforce range
        if (measureVal > 200) { // above maximum
            measureVal = 200;
        } else if (measureVal < 1) { // below minimum
            measureVal = 1;
        } else if (measureVal % 1 !== 0) { // round fractions up
            measureVal = Math.ceil(measureVal);
        }
        // convert scale
        macros['beatsPerMeasure'] = measureVal; // no conversion necessary

        // Creciendo/Diminuendo = Intensity control
        let CreciendoVal: number = Number(CControl.value);
        const CreciendoRange: number = 10;
        // enforce range
        if (CreciendoVal > CreciendoRange) { // above max
            CreciendoVal = CreciendoRange;
        } else if (CreciendoVal < -CreciendoRange) { // below min
            CreciendoVal = -CreciendoRange;
        } else if (CreciendoVal > 0 && CreciendoVal % 1 !== 0) { // round + fractions up
            CreciendoVal = Math.ceil(CreciendoVal);
        } else if (CreciendoVal < 0 && CreciendoVal % 1 !== 0) { // round - fractions down
            CreciendoVal = Math.floor(CreciendoVal);
        }
        // convert scale
        if (CreciendoVal === 0) { // bypass
            macros['creciendo'] = 1;
        } else if (CreciendoVal > 0) { // +
            macros['creciendo'] = 1 + CreciendoVal/CreciendoRange;
        } else if (CreciendoVal < 0) { // -
            macros['creciendo'] = 1 + CreciendoVal/CreciendoRange;
        } else { // bypass
            macros['creciendo'] = 1;
            console.log('macro range error: creciendo/diminuendo');
        }

        // Expressivity = Envelope Amplifier
        let expVal: number = Number(EControl.value);
        const expRange: number = 10;
        // enforce range
        if (expVal > expRange) { // above max
            expVal = expRange;
        } else if (expVal < -expRange) { // below min
            expVal = -expRange;
        } else if (expVal > 0 && expVal % 1 !== 0) { // round + fractions up
            expVal = Math.ceil(expVal);
        } else if (expVal < 0 && expVal % 1 !== 0) { // round - fractions down
            expVal = Math.floor(expVal);
        }
        // convert scale
        if (expVal === 0) { // bypass
            macros['expressivity'] = 0;
        } else if (expVal > 0) { // +
            macros['expressivity'] =  expVal/expRange;
        } else if (expVal < 0) { // -
            macros['expressivity'] = expVal/expRange;
        } else { // bypass
            macros['expressivity'] = 0;
            console.log('macro range error: Expressivity');
        }

        // Major Gusto = Drive Multiplier
        let driveMultiplier: number = Number(DMControl.value); // control range: -10 - 0 | 0 - 30, converted range: 0 - 1 | 1 - 3, mult range: 0.1X - 3X 
        const driveMultRange: number = 3; // range of multiplication
        const driveMultGran: number = 10; // granularity per unit
        // enforce range
        if (driveMultiplier > driveMultGran * driveMultRange) { // above max
            driveMultiplier = driveMultGran * driveMultRange;
        } else if (driveMultiplier < -driveMultGran) { // blow min
            driveMultiplier = -driveMultGran;
        } else if (driveMultiplier > 0 && driveMultiplier % 1 !== 0) { // round + fractions up
            driveMultiplier = Math.ceil(driveMultiplier);
        } else if (driveMultiplier < 0 && driveMultiplier % 1 !== 0) { // round - fractions down
            driveMultiplier = Math.floor(driveMultiplier);
        }
        // convert scale
        if (driveMultiplier === 0) { // bypass
            macros['driveMult'] = 1;
        } else if (driveMultiplier > 0) { // +
            macros['driveMult'] = (1 + driveMultiplier/driveMultGran) * macros['creciendo']; // 1/driveMultGran = 1 grain, 1 grain * driveMultiplier = number of grains
        } else if (driveMultiplier < 0) { // -
            macros['driveMult'] = (1 + driveMultiplier/driveMultGran) * macros['creciendo'];
        } else { // bypass
            macros['driveMult'] = 1;
            console.log('macro range error: Drive Multiplier');
        }

        // Forte-Piano = oscillator pre-gain multiplier
        let inVal: number = Number(FPControl.value); // control range: -10 - 0 | 0 - 30, converted range: 0 - 1 | 1 - 4, mult range: 0X - 3X
        // enforce range
        if (inVal > 30) { // above max
            inVal = 30;
        } else if (inVal < -10) { // below min
            inVal = -10;
        } else if (inVal > 0 && inVal % 1 !== 0) { // round + fractions up
            inVal = Math.ceil(inVal);
        } else if (inVal < 0 && inVal % 1 !== 0) { // round - fractions down
            inVal = Math.floor(inVal);
        }
        // convert scale
        if (inVal === 0) { // bypass
            macros['FortePiano'] = 1;
        } else if (inVal > 0) { // +
            macros['FortePiano'] = (1 + inVal/10) * macros['creciendo'];
        } else if (inVal < 0) { // -
            macros['FortePiano'] = macros['creciendo'] === 0 ? 0 : (1 + inVal/10) / macros['creciendo'];
        } else { // bypass
            macros['FortePiano'] = 1;
            console.log('macro range error: Forte Piano');
        }

        // variability
        let vary: number = Number(VControl.value);
        // enforce range
        if (vary > 100) { // above max
            vary = 100;
        } else if (vary < 1) { // below min
            vary = 1;
        } else if (inVal % 1 !== 0) { // round + fractions up
            inVal = Math.ceil(inVal);
        }
        // convert scale
        if (vary === 1) {
            macros['variance'] = 0;
        } else {
            macros['variance'] = vary/10 * macros['creciendo'];
        }


        
        // ARS Envelope Transient Section Ratio Controls

        // Staccato
        let staccato: number = Number(SControl.value);
        if (staccato > 100) { // above max
            staccato = 100;
        } else if (staccato < 10) { // below min
            staccato = 10;
        } else if (staccato % 1 !== 0) { // round fractions up
            staccato = Math.ceil(staccato);
        }
        staccato = (staccato/10 - 1) * 3/9 + 1; // step = 3/9 = 1/3, 1.0 - 4.0

        // Legato
        let legato: number = Number(LControl.value);
        if (legato > 100) { // above max
            legato = 100;
        } else if (legato < 10) { // below min
            legato = 10;
        } else if (legato % 1 !== 0) { // round fractions up
            legato = Math.ceil(legato);
        }
        legato = (legato/10 - 1) * 3/9 + 1; // step = 3/9 = 1/3, 1.0 - 4.0
        
        // Tenuto
        let tenuto: number = Number(TControl.value);
        if (tenuto > 100) { // above max
            tenuto = 100;
        } else if (tenuto < 10) { // below min
            tenuto = 10;
        } else if (tenuto % 1 !== 0) { // round fractions up
            tenuto = Math.ceil(tenuto);
        }
        tenuto = (tenuto/10 - 1) * 3/9 + 1; // step = 3/9 = 1/3, 1.0 - 4.0
        
        // a range of 1 to 4 creates a maximum difference in ratios of exactly 1/2
        // 4 / (4+1+1) = 4/6, 1 / (4+1+1) = 1/6, 4/6 - 1/6 = 3/6 = 1/2

        // convert articulation control ranges into transient section ratio values

        // + staccato =>   A,   R, + S
        // + legato   => - A, + R,   S
        // + tenuto   => + A,   R, - S

        // calculate transient section values from control values
        // console.log(`legato: ${legato}, tenuto: ${tenuto}, staccato: ${staccato}`);
        let A: number, R: number, S: number;
        A = 2.5 + (tenuto - legato)/2;      // 1 - 4
        R = 1 + .75*legato;                 // 2 - 4
        S = 2.5 + (staccato - tenuto)/2;    // 1 - 4
        
        // update transient sections
        macros['Attack'] = A; // 1 - 10
        macros['Release'] = R; // 3 - 10
        macros['Sustain'] = S; // 1 - 10

        // console.log(`A: ${A}, R: ${R}, S: ${S}`);
        // console.log(`MACRO | A: ${macros['Attack']}, R: ${macros['Release']}, S: ${macros['Sustain']}`);

        return true;

    } else {
        return false;
    }
};

function updateOscillator(oscID: string): boolean {
    // collects, validates, structures and stores oscillator data
    
    if (oscillatorsInitialized && osc1 && osc2 && osc3) { // test element integrity

        // get user data + add data to oscillators structure
        const oscsNodeList: NodeListOf<Element> = document.querySelectorAll('.oscs');
        const oscsKeyArray: Array<string> = Object.keys(oscillators);
        let osc: Element | undefined = undefined;
        for (let i = 0; i < oscsKeyArray.length; i++) {
            const key: string | undefined = oscsKeyArray[i];
            if (key && key === oscID) {
                const result: Element | undefined = oscsNodeList[i];
                if (result) { osc = result }
                break;
            }
        }
        if (osc) {
            // oscillator elements
            const oscGain: HTMLInputElement | null = osc.querySelector('.amplitude');
            const oscDriv: HTMLInputElement | null = osc.querySelector('.drive');
            const oscDrCh: HTMLInputElement | null = osc.querySelector('.drive-character');
            const oscVoic: HTMLInputElement | null = osc.querySelector('.voices');
            const oscRatio: HTMLInputElement | null = osc.querySelector('.frequency');
            const oscDetu: HTMLInputElement | null = osc.querySelector('.detune');
            const oscPart: HTMLInputElement | null = osc.querySelector('.partials');
            const oscType: HTMLInputElement | null = osc.querySelector('.type');
            
            // test oscilator element integrity + OSC ID
            if (oscGain && oscDriv && oscDrCh && oscVoic && oscRatio && oscDetu && oscPart && oscType) {
                
                // Oscillator properties
                const gain: number = Number(oscGain.value); // 0 - 100
                const drive: number = Number(oscDriv.value); // 0 - 10
                const driveCharacter: string = oscDrCh.value;
                const voices: number = Number(oscVoic.value);
                const ratio: number = Number(oscRatio.value);
                const detune: number = Number(oscDetu.value);
                const partials: number = Number(oscPart.value);
                const type: string = oscType.value;

                // get values from VARIABILITY ENGINE
                const {gainCalc, freqCalc, phi, phaze, timbFactor} = varyEngine(gain, ratio);

                // enforce ranges to validate user input and prevent variability engine from causing trouble
                
                // varied properties

                // gain
                let gainVal: number = gainCalc; // 0 - 1
                // enforce range
                if (gainCalc > 1) { // above max
                    gainVal = 1 - Math.random() * .1;
                } else if (gainCalc < 0) { // below min
                    gainVal = Math.random() * .1;
                }

                // console.log(oscID);
                // console.log(gain);
                // console.log(gainCalc);
                // console.log(gainVal);

                // frequency
                let freqVal: number = freqCalc;
                // enforce range
                if (freqVal > 20000) {
                    freqVal = 20000 - Math.random() * 1000;
                } else if (freqVal < 20) {
                    freqVal = 20 + Math.random() * 10;
                }

                // unvaried properties
                let voiceVal: number = voices;
                if (voiceVal > 3) { // above max
                    voiceVal = 3;
                } else if (voiceVal < 0) { // below min
                    voiceVal = 0;
                } else if (voiceVal % 1 !== 0) { // round fraction up
                    voiceVal = Math.ceil(voiceVal);
                }
                let driveVal: number = drive;
                if (driveVal > 100) { // above max
                    driveVal = 100;
                } else if (driveVal < 0) { // below min
                    driveVal = 0;
                } else if (driveVal % 1 !== 0) { // round fraction up
                    driveVal = Math.ceil(driveVal);
                }
                driveVal /= 10;
                let detuneVal: number = detune;
                if (detuneVal > 24) { // above max
                    detuneVal = 24;
                } else if (detuneVal < -24) { // below min
                    detuneVal = -24;
                } else if (detuneVal % 1 !== 0) { // round fraction up
                    detuneVal = Math.ceil(detuneVal);
                }
                let partialsVal: number = partials;
                if (partialsVal > 4096) { // above max
                    partialsVal = 4096;
                } else if (partialsVal < 16) { // below min
                    partialsVal = 16;
                } else if (partialsVal % 1 !== 0) { // round fractions up
                    partialsVal = Math.ceil(partials);
                }

                // generate waveform
                const real: Float32Array = new Float32Array(partialsVal); // real coefficients
                const imag: Float32Array = new Float32Array(partialsVal); // imaginary coefficients
                let waveform: PeriodicWave = []; // use coefficients with Inverse Fast Fourier Transform (IFFT) to generate complex waveform
                if (type === 'sine') {
                    // set partial
                    // real[1] = 1;
                    imag[1] = 1;

                } else if (type === 'triangle') {
                    // generate partials
                    for (let n = 1; n < partialsVal + 1; n++) {
                        if (n % 2 !== 0) {
                            // Triangle wave uses only odd harmonics
                            // Formula: (8 / (pi^2)) * ((-1)^((n-1)/2) / n^2)
                            const sign: number = ((n - 1) / 2) % 2 === 0 ? 1 : -1;
                            const partial: number = (8 / Math.pow(Math.PI, 2)) * (sign / Math.pow(n, 2)); // weights for cos component
                            const timbCalc: number = (Math.random() * (macros['variance'] / 10) * timbFactor); // timbral variation
                            // const out: number = partial * phaze + timbCalc;
                            const out: number = partial + (timbCalc*sign);
                            imag[n] = out;
                        } else {
                            // Even harmonics are zero
                            imag[n] = 0;
                        }
                        // Cosine terms are zero
                        real[n] = 0;
                    }

                } else if (type === 'saw') {
                    // generate partials
                    for (let n = 1; n < partialsVal + 1; n++) {
                        const partial: number = 1 / (n * Math.PI);
                        const timbCalc: number = Math.random() * (macros['variance'] / 10) * timbFactor; // timbral variation
                        const out: number = partial - timbCalc;
                        imag[n] = out;
                    }
                    
                } else if (type === 'square') {
                    // generate partials for waveform type
                    for (let n = 1; n < partialsVal; n++) {
                        if (n % 2 !== 0) {
                            const partial: number = 4 / (n * Math.PI); // Fourier series coefficient for square wave
                            const timbCalc: number = Math.random() * (macros['variance'] / 10) * timbFactor; // timbral variation
                            const out: number = partial - timbCalc;
                            imag[n] = out;
                        } else {
                            imag[n] = 0;
                        }
                    }
                    
                } else if (type === 'inf-conv-geo-series-0.5') {
                    // generate partials
                    let a: number = 0;
                    let b: number = 1;
                    for (let i = 1; i < partialsVal; i++) {
                        const timbCalc: number = Math.random() * (macros['variance'] / 10) * timbFactor; // timbral variation
                        const out: number = b - timbCalc;
                        real[i] = a;
                        imag[i] = out;
                        b *= .5;
                    }
                
                }

                // DC offset (horizontal phaze)
                // automatically set to 0 by setPeriodicWave method
                // setting it for safety
                real[0] = 0;
                imag[0] = 0;

                // Normalize waveform
                waveform = normEngine(partialsVal, real, imag);
                
                // assign new oscillator data to initialized structure
                oscillators[oscID]['waveform'] = waveform;
                oscillators[oscID]['waveType'] = oscType; // keep wave type to prevent expensive analysis on waveform
                oscillators[oscID]['oscVoices'] = voiceVal + 1; // voiceVal is additional voices to first
                oscillators[oscID]['gain'] = gainVal;
                oscillators[oscID]['drive'] = driveVal;
                oscillators[oscID]['driveCharacter'] = driveCharacter;
                oscillators[oscID]['freq'] = freqVal;
                oscillators[oscID]['detune'] = detuneVal;
                return true;

            } else {
                console.log('parameter elements not found');
                return false;
            }
        } else {
            console.log('oscillator element not found');
            return false;
        }
    } else {
        console.log('oscillator element integrity degraded');
        return false;
    }
};

function updateSequence(seqID: string): boolean {
    // collects, validates, structures and stores sequencer data
    if (sequencersInitialized && seq1 && seq2 && seq3) {
            
        // get user data + add to sequencers structure
        const seqs: NodeListOf<Element> = document.querySelectorAll('.seqs');
        const seqsKeyArray: Array<string> = Object.keys(sequencers);
        let seq: Element | undefined = undefined;
        for (let i = 0; i < seqsKeyArray.length; i++) {
            const key: string | undefined = seqsKeyArray[i];
            if (key && key === seqID) {
                const result: Element | undefined = seqs[i];
                if (result) { seq = result }
                break;
            }
        }
        
        // node itegrity
        if (seq) {
            // Sequencer Elements
            const stagesEl: HTMLInputElement | null = seq.querySelector('.stages');
            const levelsEl: HTMLInputElement | null = seq.querySelector('.stage-levels');
            const seqRateEl: HTMLInputElement | null = seq.querySelector('.sequence-rate');
            const filterTypeEL: HTMLInputElement | null = seq.querySelector('.filter-type');
            const filterCutoffEL: HTMLInputElement | null = seq.querySelector('.filter-cutoff');
            const filterResonanceEl: HTMLInputElement | null = seq.querySelector('.filter-resonance');
            const ampModEl: HTMLInputElement | null = seq.querySelector('.amp-mod');
            const filtModEl: HTMLInputElement | null = seq.querySelector('.filt-mod');
            const freqModEl: HTMLInputElement | null = seq.querySelector('.freq-mod');
            const ampSeqLvlsContEl: HTMLElement | null = seq.querySelector('.amp-sequence-leveler-container');
            const filtSeqLvlsContEl: HTMLElement | null = seq.querySelector('.filt-sequence-leveler-container');
            const freqSeqLvlsContEl: HTMLElement | null = seq.querySelector('.freq-sequence-leveler-container');

            if (stagesEl && levelsEl && seqRateEl && filterTypeEL && filterCutoffEL && filterResonanceEl && ampModEl && filtModEl && freqModEl && ampSeqLvlsContEl && filtSeqLvlsContEl && freqSeqLvlsContEl) {

                // Sequencer Parameters
                const stages: number = Number(stagesEl.value);
                const levels: number = Number(levelsEl.value);
                const seqRate: string = ['1/32', '1/16', '1/8', '1/4', '1/2', '1/1', '2/1'].includes(seqRateEl.value) ? seqRateEl.value : '1/4';
                const filtType: string = ['allpass', 'bandpass', 'highpass', 'highshelf', 'lowpass', 'lowshelf', 'notch', 'peaking'].includes(filterTypeEL.value) ? filterTypeEL.value : 'lowpass';
                const cutoff: number = Number(filterCutoffEL.value);
                const resonance: number = Number(filterResonanceEl.value);
                const ampMod: number = Number(ampModEl.value);
                const filtMod: number = Number(filtModEl.value);
                const freqMod: number = Number(freqModEl.value);

                // collect Amp level from each stage
                // collect Filter level from each stage
                // collect Frequency level from each stage
                const ampLvlsStageList: NodeListOf<Element> = ampSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                const filtLvlsStageList: NodeListOf<Element> = filtSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                const freqLvlsStageList: NodeListOf<Element> = freqSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                let ampLvls: Array<number> = []; // store levels
                let filtLvls: Array<number> = []; // store levels
                let freqLvls: Array<number> = []; // store levels
                for (let stage = 0; stage < stages; stage++) { // number of stages should be equal between amp, filt, and freq
                    const ampStageLevelList: NodeListOf<Element> | undefined = ampLvlsStageList[stage]?.querySelectorAll('div');
                    const filtStageLevelList: NodeListOf<Element> | undefined = filtLvlsStageList[stage]?.querySelectorAll('div');
                    const freqStageLevelList: NodeListOf<Element> | undefined = freqLvlsStageList[stage]?.querySelectorAll('div');
                    if (ampStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (ampStageLevelList[level]?.classList.contains('level-style')) {
                            ampLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        ampLvls.push(NaN);
                    }
                    if (filtStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (filtStageLevelList[level]?.classList.contains('level-style')) {
                            filtLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        filtLvls.push(NaN);
                    }
                    if (freqStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (freqStageLevelList[level]?.classList.contains('level-style')) {
                            freqLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        freqLvls.push(NaN);
                    }
                }

                // assign new sequencer data to initialized structure
                sequencers[seqID]['stages'] = Math.max(2, Math.min(36, stages));
                sequencers[seqID]['levels'] = Math.max(2, Math.min(25, levels));
                sequencers[seqID]['seqRate'] = seqRate;
                sequencers[seqID]['filtType'] = filtType;
                sequencers[seqID]['cutoff'] = Math.max(100, Math.min(20000, cutoff));
                sequencers[seqID]['resonance'] = Math.max(0.1, Math.min(10, resonance));
                sequencers[seqID]['ampMod'] = Math.max(0, Math.min(10, ampMod));
                sequencers[seqID]['filtMod'] = Math.max(-10, Math.min(10, filtMod));
                sequencers[seqID]['freqMod'] = Math.max(-24, Math.min(24, freqMod));
                sequencers[seqID]['ampLvls'] = ampLvls;
                sequencers[seqID]['filtLvls'] = filtLvls;
                sequencers[seqID]['freqLvls'] = freqLvls;
                return true;

            } else {
                console.log('Sequencer parameter not found');
                return false;
            }
        } else {
            console.log('Sequencer element not found');
            return false;
        }
    } else {
        console.log('sequencer element integrity degraded');
        return false;
    }
};

function updateFX(): boolean {
    if (FXInitialized && DryWetFX && EQBandControl1 && EQBandControl2 && EQBandControl3 && EQCutoffControl1 && EQCutoffControl2 && EQQControl && DDLDryControl && DDLWetControl && DDLFeedControl && DDLTimeControl && fmRatioControl && fmDepthControl && fmLFOFreqControl && fmLFOAmpControl && amRatioControl && amDepthControl && amLFOFreqControl && amLFOAmpControl) {

        // DryWet
        let dryWetVal: number = Number(DryWetFX.value); // -50 - 50
        const DWrange: number = 50; // range of symetrical control
        // enforce range
        if (dryWetVal > DWrange) {
            dryWetVal = DWrange;
        } else if (dryWetVal < -DWrange) {
            dryWetVal = -DWrange;
        } else if (dryWetVal % 1 !== 0) {
            dryWetVal = Math.ceil(dryWetVal);
        }
        // convert scale
        if (dryWetVal === 0) {
            dryWetVal = 1;
        } else if (dryWetVal > 0) {
            dryWetVal = 1 + dryWetVal/DWrange;
        } else if (dryWetVal < 0) {
            dryWetVal = 1 + dryWetVal/DWrange;
        }
        FXdata['DryWet'] = dryWetVal;

        // EQUALIZER

        // band level 1
        let bandVal1: number = Number(EQBandControl1.value);
        // enfore range
        if (bandVal1 > 100) { // above maximum
            bandVal1 = 100;
        } else if (bandVal1 < 0) { // below minimum
            bandVal1 = 0;
        } else if (bandVal1 % 1 !== 0) { // round up fractions
            bandVal1 = Math.ceil(bandVal1);
        }
        // convert scale
        FXdata['EQ']['b1'] = bandVal1/100;
        
        // band level 2
        let bandVal2: number = Number(EQBandControl2.value);
        // enfore range
        if (bandVal2 > 100) { // above maximum
            bandVal2 = 100;
        } else if (bandVal2 < 0) { // below minimum
            bandVal2 = 0;
        } else if (bandVal2 % 1 !== 0) { // round up fractions
            bandVal2 = Math.ceil(bandVal2);
        }
        // convert scale
        FXdata['EQ']['b2'] = bandVal2/100;
        
        // band level 3
        let bandVal3: number = Number(EQBandControl3.value);
        // enfore range
        if (bandVal3 > 100) { // above maximum
            bandVal3 = 100;
        } else if (bandVal3 < 0) { // below minimum
            bandVal3 = 0;
        } else if (bandVal3 % 1 !== 0) { // round up fractions
            bandVal3 = Math.ceil(bandVal3);
        }
        // convert scale
        FXdata['EQ']['b3'] = bandVal3/100;
        
        // Cutoff 1
        let cutoffVal1: number = Number(EQCutoffControl1.value);
        // enfore range
        if (cutoffVal1 > 20000) { // above maximum
            cutoffVal1 = 20000;
        } else if (cutoffVal1 < 100) { // below minimum
            cutoffVal1 = 100;
        } else if (cutoffVal1 % 1 !== 0) { // round up fractions
            cutoffVal1 = Math.ceil(cutoffVal1);
        }
        // convert scale
        FXdata['EQ']['c1'] = cutoffVal1;
        
        // Cutoff 2
        let cutoffVal2: number = Number(EQCutoffControl2.value);
        // enfore range
        if (cutoffVal2 > 20000) { // above maximum
            cutoffVal2 = 20000;
        } else if (cutoffVal2 < 100) { // below minimum
            cutoffVal2 = 100;
        } else if (cutoffVal2 % 1 !== 0) { // round up fractions
            cutoffVal2 = Math.ceil(cutoffVal2);
        }
        // convert scale
        FXdata['EQ']['c2'] = cutoffVal2;

        // Resonance control
        let QControlVal: number = Number(EQQControl.value);
        // enfore range
        if (QControlVal > 100) { // above maximum
            QControlVal = 100;
        } else if (QControlVal < 1) { // below minimum
            QControlVal = 1;
        } else if (QControlVal % 1 !== 0) { // round up fractions
            QControlVal = Math.ceil(QControlVal);
        }
        // convert scale
        FXdata['EQ']['Q'] = QControlVal/100;


        // Dynamic Delay Line
        

        // DDL Dry control
        let DDLDryVal: number = Number(DDLDryControl.value);
        // enfore range
        if (DDLDryVal > 100) { // above maximum
            DDLDryVal = 100;
        } else if (DDLDryVal < 0) { // below minimum
            DDLDryVal = 0;
        } else if (DDLDryVal % 1 !== 0) { // round up fractions
            DDLDryVal = Math.ceil(DDLDryVal);
        }
        // convert scale
        FXdata['DDL']['dry'] = DDLDryVal/100;
        
        // DDL Dry control
        let DDLWetVal: number = Number(DDLWetControl.value);
        // enfore range
        if (DDLWetVal > 100) { // above maximum
            DDLWetVal = 100;
        } else if (DDLWetVal < 0) { // below minimum
            DDLWetVal = 0;
        } else if (DDLWetVal % 1 !== 0) { // round up fractions
            DDLWetVal = Math.ceil(DDLWetVal);
        }
        // convert scale
        FXdata['DDL']['wet'] = DDLWetVal/100;
        
        // DDL Dry control
        let DDLFeedVal: number = Number(DDLFeedControl.value);
        // enfore range
        if (DDLFeedVal > 80) { // above maximum
            DDLFeedVal = 90;
        } else if (DDLFeedVal < 1) { // below minimum
            DDLFeedVal = 1;
        } else if (DDLFeedVal % 1 !== 0) { // round up fractions
            DDLFeedVal = Math.ceil(DDLFeedVal);
        }
        // convert scale
        FXdata['DDL']['feed'] = DDLFeedVal/100;
        
        // DDL Dry control
        let DDLTimeVal: number = Number(DDLTimeControl.value);
        // enfore range
        if (DDLTimeVal > 3000) { // above maximum
            DDLTimeVal = 3000;
        } else if (DDLTimeVal < 5) { // below minimum
            DDLTimeVal = 5;
        } else if (DDLTimeVal % 1 !== 0) { // round up fractions
            DDLTimeVal = Math.ceil(DDLTimeVal);
        }
        // convert scale
        FXdata['DDL']['time'] = DDLTimeVal/1000; // millseconds to seconds

        // Modulation

        // FM Ratio Control
        let fmRatioVal: number = Number(fmRatioControl.value);
        // enfore range
        if (fmRatioVal > 100) { // above maximum
            fmRatioVal = 100;
        } else if (fmRatioVal < 1) { // below minimum
            fmRatioVal = 1;
        } else if (fmRatioVal % 1 !== 0) { // round up fractions
            fmRatioVal = Math.ceil(fmRatioVal);
        }
        // convert scale
        FXdata['FM']['ratio'] = fmRatioVal;

        // FM Depth Control
        let fmDepthVal: number = Number(fmDepthControl.value);
        // enfore range
        if (fmDepthVal > 100) { // above maximum
            fmDepthVal = 100;
        } else if (fmDepthVal < 0) { // below minimum
            fmDepthVal = 0;
        } else if (fmDepthVal % 1 !== 0) { // round up fractions
            fmDepthVal = Math.ceil(fmDepthVal);
        }
        // convert scale
        FXdata['FM']['depth'] = fmDepthVal;

        // FM LFO Frequency
        let fmLFOfreqVal: number = Number(fmLFOFreqControl.value);
        // enfore range
        if (fmLFOfreqVal > 100) { // above maximum
            fmLFOfreqVal = 100;
        } else if (fmLFOfreqVal < 1) { // below minimum
            fmLFOfreqVal = 1;
        } else if (fmLFOfreqVal % 1 !== 0) { // round up fractions
            fmLFOfreqVal = Math.ceil(fmLFOfreqVal);
        }
        // convert scale
        FXdata['FM']['LFOFreq'] = fmLFOfreqVal;

        // FM LFO Amplitude
        let fmLFOAmpVal: number = Number(fmLFOAmpControl.value);
        // enfore range
        if (fmLFOAmpVal > 100) { // above maximum
            fmLFOAmpVal = 100;
        } else if (fmLFOAmpVal < 1) { // below minimum
            fmLFOAmpVal = 1;
        } else if (fmLFOAmpVal % 1 !== 0) { // round up fractions
            fmLFOAmpVal = Math.ceil(fmLFOAmpVal);
        }
        // convert scale
        FXdata['FM']['LFOAmp'] = fmLFOAmpVal/100;

        // AM Modulation

        // FM Ratio Control
        let amRatioVal: number = Number(amRatioControl.value);
        // enfore range
        if (amRatioVal > 100) { // above maximum
            amRatioVal = 100;
        } else if (amRatioVal < 1) { // below minimum
            amRatioVal = 1;
        } else if (amRatioVal % 1 !== 0) { // round up fractions
            amRatioVal = Math.ceil(amRatioVal);
        }
        // convert scale
        FXdata['AM']['ratio'] = amRatioVal;

        // FM Depth Control
        let amDepthVal: number = Number(amDepthControl.value);
        // enfore range
        if (amDepthVal > 100) { // above maximum
            amDepthVal = 100;
        } else if (amDepthVal < 0) { // below minimum
            amDepthVal = 0;
        } else if (amDepthVal % 1 !== 0) { // round up fractions
            amDepthVal = Math.ceil(amDepthVal);
        }
        // convert scale
        FXdata['AM']['depth'] = amDepthVal;

        // FM LFO Frequency
        let amLFOfreqVal: number = Number(amLFOFreqControl.value);
        // enfore range
        if (amLFOfreqVal > 100) { // above maximum
            amLFOfreqVal = 100;
        } else if (amLFOfreqVal < 1) { // below minimum
            amLFOfreqVal = 1;
        } else if (amLFOfreqVal % 1 !== 0) { // round up fractions
            amLFOfreqVal = Math.ceil(amLFOfreqVal);
        }
        // convert scale
        FXdata['AM']['LFOFreq'] = amLFOfreqVal/100;

        // FM LFO Amplitude
        let amLFOAmpVal: number = Number(amLFOAmpControl.value);
        // enfore range
        if (amLFOAmpVal > 100) { // above maximum
            amLFOAmpVal = 100;
        } else if (amLFOAmpVal < 1) { // below minimum
            amLFOAmpVal = 1;
        } else if (amLFOAmpVal % 1 !== 0) { // round up fractions
            amLFOAmpVal = Math.ceil(amLFOAmpVal);
        }
        // convert scale
        FXdata['AM']['LFOAmp'] = amLFOAmpVal;

        return true;
    } else {
        return false;
    }
};

// setup functions (helper functions for buildup process)
function setupSequencer(seqID:string, oscFreq:number, oscVoic:number, inputNode:AudioNode): BiquadFilterNode | boolean {
    if (sequencersInitialized) {
        // setup sequencer

        // 1 sequencer stage is a sequencer beat
        // 1 sequencer beat is a rate

        // get sequencer data
        const seq = sequencers[seqID]; // sequencer object
        const levels: number = seq['levels']; // default = 25
        const type: BiquadFilterType = seq['filtType']; // default lowpass
        const cutoff: number = seq['cutoff']; // defualt 1000
        const resonance: number = seq['resonance']; // default 1
        let ampMod: number = seq['ampMod']; // 0 - 10
        let filtMod: number = seq['filtMod']; // -10 - 10
        let freqMod: number = seq['freqMod']; // -24 - 24
        const ampLvls: Array<number> = seq['ampLvls']; // amplitude control levels
        const filtLvls: Array<number> = seq['filtLvls']; // filter control levels
        const freqLvls: Array<number> = seq['freqLvls']; // frequency control levels
        const stages: number = Number(seq['stages']); // stages property of sequence object, number of stage durations per sequence
        // measures per minute  = beats per minute / beats per measure
        // minutes per measure = 1 / measures per minute
        // millisecs per measure = minutes per measure * (60 seconds / 1 minute) * (1000 millisecs / 1 second)
        const measureDuration: number = 1 / (macros['tempo'] / macros['beatsPerMeasure']) * 60 * 1000; // milliseconds per measure
        const rate: number = Number(seq['seqRate'].split('/')[0]) / Number(seq['seqRate'].split('/')[1]); // rate = percentage of measure per stage
        const stageDuration: number = measureDuration * rate; // measureDuration adjusted by rate
        // const sequenceDuration: number = stageDuration * stages; // duration of entire sequence

        // scale range
        ampMod = ampMod / 10; // 0 - 1

        // scale range
        filtMod = Math.abs(cutoff - 100) * (filtMod/10); // percentage down to min frequency

        // scale range
        // freqMod = freqMod

        // get voices for sequencer frequency leveling
        let oscs: Array<OscillatorNode> = [];
        for (let voice = voices.length - oscVoic; voice < voices.length; voice++) {
            const v: OscillatorNode | undefined = voices[voice];
            if (v) { oscs.push(v) };
        }

        // create and configure sequencer nodes
        const gainNode: GainNode = audioContext.createGain(); // node to control amp leveling
        sequencesGain.push(gainNode);
        const filterNode: BiquadFilterNode = new BiquadFilterNode(audioContext, {
            type: type,
            frequency: cutoff,
            Q: resonance
        }); // node to control filter leveling
        inputNode.connect(gainNode);
        gainNode.connect(filterNode);
        
        // prime data for sequence performance
        for (let i = 0; i < stages; i++) {
            const amp: number | undefined = ampLvls[i]; // 0 - levels
            const filter: number | undefined = filtLvls[i]; // 0 - levels
            const frequency: number | undefined = freqLvls[i]; // 0 - levels
            // level percent of modifier scaled within property range
            if (amp !== undefined) {
                ampLvls[i] = amp / (levels - 1) * ampMod;
            }

            if (filter !== undefined) {
                filtLvls[i] = filter / (levels - 1) * filtMod;
            }

            if (frequency !== undefined) {
                // add ratio to 1 for pitch up and subtract ratio from 1 for pitch down and assign 1 to 0 values
                // l = leveler level (zero based)
                // n = number of values for level
                // k = number of maximum cents
                
                // f = ceil| l / (n - 1) * k |
                // f represents percentage of maximum cents for the level of a stage
                // r = {
                //     f > 0 : 1 + (f / 12)
                //     f < 0 : 1 + (f / 24 * .75)
                //     f = 0 : 1
                // }
                // r represents a ratio with a root frequency, whose product is a new frequency modified by f ammount
                const freq: number = Math.ceil(frequency / (levels - 1) * freqMod);
                const ratio: number = freq === 0 ? 1 : 2**(freq/12);
                freqLvls[i] = ratio > 3 ? 3 : ratio < .25 ? .25 : ratio;
            }
        }

        // console.log('stage duration');
        // console.log(stageDuration);
        // console.log('Sequence Duration');
        // console.log(sequenceDuration);

        // console.log('amp mod');
        // console.log(ampMod);
        // console.log('filt mod');
        // console.log(filtMod);
        // console.log('freq mod');
        // console.log(freqMod);

        // console.log('amp');
        // console.log(ampLvls);
        // console.log('filter');
        // console.log(filtLvls);
        // console.log('frequency');
        // console.log(freqLvls);

        // Sequencer parameters
        const root: number = oscFreq; // stores root frequency for frequency sequence

        // smallest allowed frequency change between stages
        // 32 bit representation of numbers in frequency audioparam limits ammount of change
        // const minFreqDelta: number = 0.00195; // calibrated to 20 kHz
        // const minFreqDelta: number = 0.0009765625; // calibrated to 10 kHz
        const minFreqDelta: number = 0.000061; // calibrated to 1 kHz
        // const minFreqDelta: number = 0.000012; // calibrated to 100 Hz
        // const minFreqDelta: number = 0.0000019; // calibrated to 20 Hz

        // ARS Envelope Characteristics
        const expMac: number = macros['expressivity']; // -1 - 1
        const envelope: number = Math.abs(expMac)**.5; // take absolute value and convert scale to radical scale
        const Amac: number = macros['Attack']; // 1 - 10
        const Rmac: number = macros['Release']; // 1 - 10
        const Smac: number = macros['Sustain']; // 1 - 10
        const whole: number = Amac + Rmac + Smac; // use summation as whole to prevent any value from exceeding maximum
        const interTransient: number = .00005; // time in seconds for transition into and out of transient curve in section (1/2 for either end)
        const stageSeconds: number = stageDuration/1000; // stage duration in seconds
        const stageSecondsTrim: number = stageSeconds - 3*interTransient; // trim intertransient spacing
        
        // transient section is some percentage of the total seconds in a stage
        const A: number = Amac/whole * stageSecondsTrim; // attack transient section druation in seconds
        const R: number = Rmac/whole * stageSecondsTrim; // release transient section druation in seconds
        const S: number = Smac/whole * stageSecondsTrim; // sustain transient section druation in seconds
        
        // interTransient/2 | A section | interTransient/2 | interTransient/2 | R section | interTransient/2 | interTransient/2 | S section | interTransient/2
        const Astart: number = interTransient/2; // start delay in seconds for A transient section
        const Rstart: number = Astart + A + interTransient; // start delay in seconds for R transient section
        // const Sstart: number = Rstart + R + interTransient; // start delay in seconds for S transient section
        
        // no section is less than minimum milliseconds
        const sectionCondition: boolean = A >= .05 && R >= .05 && S >= .05;
        // total of transient sections equals duration of stage
        const durationCondition: boolean = Math.abs(stageSeconds - (interTransient*3 + A + R + S)) < .5 * 10**(-10);
        // enable envelope by conditions
        const envelopeEnabled: boolean = sectionCondition && durationCondition;

        // console.log(seqID);
        // console.log(`duration: ${durationCondition}, section: ${sectionCondition}`);
        // console.log(`cond1: ${stageSeconds}, cond2: ${interTransient*3 + A + R + S}`);

        const delta: number = macros['delta']; // .02 - 2, controls pitch change rate
        const timeConstant: number = stageSeconds/(25*delta); // uses delta to calculate time constant for setTargetAtTime

        // First Stage of Sequence

        // set amp
        if (ampMod !== 0) {
            const amp: number | undefined = ampLvls[0];
            if (amp !== undefined) {
                // first stage of ARS Amp envelope
                if (envelopeEnabled && expMac > 0) {

                    // positive envelope mode
                    const initGain: number = 1 - envelope;
                    const gainChange: number = initGain - amp;
                    const current = audioContext.currentTime;

                    // console.log('Positive Envelope Mode');
                    // console.log(`A: ${A*1000 | 0} R: ${R*1000 | 0} S: ${S*1000 | 0}`);
                    // console.log(`amp: ${amp}, envelope: ${envelope}, initial gain: ${initGain}, gain change: ${gainChange}`);

                    // Attack
                    gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain + gainChange)), current + Astart, A/4);
                    
                    // Release
                    gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain - gainChange)), current + Rstart, R/4);
                    
                    // Sustain
                    // gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain)),              current + Sstart, S/4);

                } else if (envelopeEnabled && expMac < 0) {

                    // negative envelope mode (default)
                    const initGain: number = 1 - envelope;
                    const gainChange: number = amp - initGain;

                    // console.log('Negative Envelope Mode');
                    // console.log(`A: ${A*1000 | 0} R: ${R*1000 | 0} S: ${S*1000 | 0}`);
                    // console.log(`amp: ${amp}, envelope: ${envelope}, initial gain: ${initGain}, gain change: ${gainChange}`);
                    
                    const current = audioContext.currentTime;

                    // Attack
                    gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain + gainChange)), current + Astart, A/4);
                    
                    // Release
                    gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain - gainChange)), current + Rstart, R/4);
                    
                    // Sustain
                    // gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain)),              current + Sstart, S/4);

                } else {
                    // use target for smooth transition and consistent behavior when ARS Amp Envelope is disabled
                    gainNode.gain.setTargetAtTime(amp, audioContext.currentTime, timeConstant);
                }
            }
        }
        
        // set filter
        if (filtMod !== 0) {
            const filter: number | undefined = filtLvls[0];
            if (filter !== undefined) {
                // console.log(cutoff + filter);
                filterNode.frequency.setTargetAtTime(cutoff + filter, audioContext.currentTime, timeConstant);
            }
        }
        
        // set frequency
        if (freqMod !== 0) {
            const ratio: number | undefined = freqLvls[0];
            if (ratio !== undefined) {
                // voice frequency change spread
                // console.log(root * ratio);
                oscs.forEach((osc) => {
                    if (Math.abs(root * ratio - root) < minFreqDelta) {
                        if (ratio > 1) {
                            // minimum addition
                            osc.frequency.setTargetAtTime(root + minFreqDelta, audioContext.currentTime, timeConstant);
                        } else {
                            // minimum subtraction
                            osc.frequency.setTargetAtTime(root - minFreqDelta, audioContext.currentTime, timeConstant);
                        }
                    } else {
                        // default behavior
                        osc.frequency.setTargetAtTime(root * ratio, audioContext.currentTime, timeConstant);
                    }
                })
            }
        }

        // schedule sequence events using primed data
        let stage: number = 1; // start on second stage
        sequences[seqID] = setInterval(() => {
            // console.log('sequence');

            // set amp
            if (ampMod !== 0) {
                const amp: number | undefined = ampLvls[stage];
                if (amp !== undefined) {
                    // console.log(amp);

                    // create ARS Amp Envelope within stage
                    if (envelopeEnabled && expMac > 0) {

                        // positive envelope mode
                        const initGain: number = 1 - envelope;
                        const gainChange: number = initGain - amp;
                        const current = audioContext.currentTime;

                        // console.log('Positive Envelope Mode');
                        // console.log(`A: ${A*1000 | 0} R: ${R*1000 | 0} S: ${S*1000 | 0}`);
                        // console.log(`amp: ${amp}, envelope: ${envelope}, initial gain: ${initGain}, gain change: ${gainChange}`);
                        // delay, duration, initial gain, gain change amount, gain node

                        // Attack
                        gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain + gainChange)), current + Astart, A/4);
                        
                        // Release
                        gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain - gainChange)), current + Rstart, R/4);
                        
                        // Sustain
                        // gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain)),              current + Sstart, S/4);

                    } else if (envelopeEnabled && expMac < 0) {

                        // negative envelope mode (default)
                        const initGain: number = 1 - envelope;
                        const gainChange: number = amp - initGain;
                        const current = audioContext.currentTime;

                        // console.log('Negative Envelope Mode');
                        // console.log(`A: ${A*1000 | 0} R: ${R*1000 | 0} S: ${S*1000 | 0}`);
                        // console.log(`amp: ${amp}, envelope: ${envelope}, initial gain: ${initGain}, gain change: ${gainChange}`);

                        // Attack
                        gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain + gainChange)), current + Astart, A/4);
                        
                        // Release
                        gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain - gainChange)), current + Rstart, R/4);
                        
                        // Sustain
                        // gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, initGain)),              current + Sstart, S/4);

                    } else {
                        // use target for smooth transition and consistent behavior when ARS Amp Envelope is disabled
                        gainNode.gain.setTargetAtTime(amp, audioContext.currentTime, timeConstant);
                    }
                }
            }
            
            // set filter
            if (filtMod !== 0) {
                const filter: number | undefined = filtLvls[stage];
                if (filter !== undefined) {
                    // console.log(cutoff + filter);
                    filterNode.frequency.setTargetAtTime(cutoff + filter, audioContext.currentTime, timeConstant);
                }
            }
            
            // set frequency
            if (freqMod !== 0) {
                const ratio: number | undefined = freqLvls[stage];
                if (ratio !== undefined) {
                    // voice frequency change spread
                    // console.log(root * ratio);
                    oscs.forEach((osc) => {
                        if (Math.abs(root * ratio - root) < minFreqDelta) {
                            if (ratio > 1) {
                                // minimum addition
                                osc.frequency.setTargetAtTime(root + minFreqDelta, audioContext.currentTime, timeConstant);
                            } else {
                                // minimum subtraction
                                osc.frequency.setTargetAtTime(root - minFreqDelta, audioContext.currentTime, timeConstant);
                            }
                        } else {
                            // default behavior
                            osc.frequency.setTargetAtTime(root * ratio, audioContext.currentTime, timeConstant);
                        }
                    })
                }
            }

            // prepare stage variable for next stage
            stage += 1;
            if (stage === stages) { // cycle back through sequence
                stage = 0;
            }

        }, stageDuration);

        return filterNode;

    } else {
        console.log(`cannot setup sequence ${seqID} before initialization`);
        return false;
    }
};

function setupFM(ratio: number, depth: number, LFOfreq: number, LFOAmp: number): void {
    // frequency modulation effect
    const modulator: OscillatorNode = audioContext.createOscillator();
    const modGain: GainNode = audioContext.createGain();
    modulator.type = 'sine';
    modulator.frequency.value = macros['RootFreq'] * (1/ratio);
    modGain.gain.value = depth;

    const LFO: OscillatorNode = audioContext.createOscillator();
    const LFOGain: GainNode = audioContext.createGain();
    LFO.type = 'triangle';
    LFO.frequency.value = LFOfreq / 25;
    LFOGain.gain.value = LFOAmp * depth; // percentage of depth modulation
    
    // route nodes together
    LFO.connect(LFOGain);
    LFOGain.connect(modGain.gain);
    modulator.connect(modGain);
    
    // store in structure for stopping
    mods.push(modulator);
    mods.push(LFO);

    // connect to voices
    voices.forEach((voice) => {modGain.connect(voice.frequency)});
};

function setupAM(input: AudioNode, ratio: number, depth: number, LFOfreq: number, LFOAmp: number): GainNode {
    // amplitude modulation effect
    const modulator: OscillatorNode = audioContext.createOscillator();
    const modGain: GainNode = audioContext.createGain();
    modulator.type = 'sine';
    modulator.frequency.value = macros['RootFreq'] * (ratio/100);
    modGain.gain.value = depth;

    const LFO: OscillatorNode = audioContext.createOscillator();
    const LFOGain: GainNode = audioContext.createGain();
    LFO.type = 'triangle';
    LFO.frequency.value = LFOfreq;
    LFOGain.gain.value = LFOAmp * (depth / 25); // percentage of depth modulation

    const output: GainNode = audioContext.createGain();
    
    // route nodes together
    LFO.connect(LFOGain);
    LFOGain.connect(modulator.frequency);
    modulator.connect(modGain);

    input.connect(output); // route signal through
    modGain.connect(output.gain); // apply modulation to signal

    // store in structure for stopping
    mods.push(modulator);
    mods.push(LFO);

    return output;
};

function setupDDL(input: AudioNode, dryLevel: number, wetLevel: number, feedLevel: number, timeLevel: number): AudioNode {
    // dynamic delay line effect
    
    const dry: GainNode = audioContext.createGain();
    dry.gain.value = dryLevel; // dry amount

    const wet: GainNode = audioContext.createGain();
    wet.gain.value = wetLevel; // wet amount

    const feedback: GainNode = audioContext.createGain();
    feedback.gain.value = feedLevel; // feedback amount

    const delay: DelayNode = audioContext.createDelay();
    delay.delayTime.value = timeLevel; // in seconds

    const output: GainNode = audioContext.createGain();

    input.connect(dry);
    dry.connect(output);

    input.connect(wet);
    wet.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(output);

    return output;
};

function setupEQ(input: AudioNode, b1: number, b2: number, b3: number, cutoff1: number, cutoff2: number, Q: number): AudioNode {
    // 3 pass parameteric equalizer

    // Route Map
    // input > splitter > low pass
    //                  > band pass
    //                  > high pass

    // low pass  : biquad1 > band1 > summer
    // band pass : biquadA > biquadB > band2 > summer
    // high pass : biquad2 > band3 > summer

    let c1: number = cutoff1;
    let c2: number = cutoff2;
    if (cutoff1 > cutoff2) { // switch cutoffs
        c1 = cutoff2;
        c2 = cutoff1;
    }

    // store bypassing conditions
    const bypass: Array<boolean> = [c1 === 100, c1 === c2, c2 === 20000];

    // reduce level by number of splits
    const splitter: GainNode = audioContext.createGain();
    let bands = 3;
    bypass.forEach((b) => { if (b) {bands -= 1} }); // count bypasses
    splitter.gain.value = 1/Math.min(1, bands);
    input.connect(splitter);

    // low pass
    const band1: GainNode = audioContext.createGain();
    if (!bypass[0]) { // band 1 not bypassed
        const biquad1: BiquadFilterNode = new BiquadFilterNode(audioContext, {
            type: "lowpass",
            frequency: Math.max(100, Math.min(20000, c1)),
            Q: Math.max(.1, Math.min(5, Q/2)),
        });
        band1.gain.value = Math.max(0, Math.min(1, b1)); // band 1 level
        splitter.connect(biquad1);
        biquad1.connect(band1);
    }
    
    // band pass
    const band2: GainNode = audioContext.createGain();
    if (!bypass[1]) { // band 2 not bypassed
        const biquadA: BiquadFilterNode = new BiquadFilterNode(audioContext, {
            type: "highpass",
            frequency: Math.max(100, Math.min(20000, c1)),
            Q: Math.max(.1, Math.min(5, Q/2)),
        });
        const biquadB: BiquadFilterNode = new BiquadFilterNode(audioContext, {
            type: "lowpass",
            frequency: Math.max(100, Math.min(20000, c2)),
            Q: Math.max(.1, Math.min(5, Q/2)),
        });
        band2.gain.value = Math.max(0, Math.min(1, b2)); // band 2 level
        splitter.connect(biquadA);
        biquadA.connect(biquadB);
        biquadB.connect(band2);
    }
    
    // high pass
    const band3: GainNode = audioContext.createGain();
    if (!bypass[2]) { // band 3 not bypassed
        const biquad2: BiquadFilterNode = new BiquadFilterNode(audioContext, {
            type: "highpass",
            frequency: Math.max(100, Math.min(20000, c2)),
            Q: Math.max(.1, Math.min(5, Q/2)),
        });
        band3.gain.value = Math.max(0, Math.min(1, b3)); // band 3 level
        splitter.connect(biquad2);
        biquad2.connect(band3);
    }

    const summer: GainNode = audioContext.createGain();
    band1.connect(summer);
    band2.connect(summer);
    band3.connect(summer);

    return summer;
};

// playback functions
function breakdown(): void {
    // mute all voices
    voices.forEach((osc) => { osc.stop(audioContext.currentTime) });
    // stop all modulations
    mods.forEach((osc) => { osc.stop(audioContext.currentTime) });
    // cancel all scheduled transients for sequencer ARS Envelope
    sequencesGain.forEach((gainNode) => { gainNode.gain.cancelScheduledValues(audioContext.currentTime) });
    // stop all sequences
    const sequenceKeys: Array<string> = Object.keys(sequences);
    for (const seqID of sequenceKeys) {clearInterval(sequences[seqID])};
    // deactivate all audioWorkletNodes
    for (const node of audioWorkletNodes) {
        node.disconnect(); // remove from audio context
        node.port.postMessage({'action': 'deactivate'}); // deactivate process and cleanup
    }
    // clear voices data
    voices = [];
    // clear modulation data
    mods = [];
    // clear sequences data
    sequences = {};
    sequencesGain = [];
    // clear analysis data
    analysis = {};
    // clear audioWorkletNode data
    audioWorkletNodes = [];
};

function buildup(update = 'all'): void {
    // validates update argument
    // runs breakdown
    // argument value determines updates
    // updates all macros data
    // updates all oscillators data
    // updates all sequencers data
    // updates all FX data
    // regenerates all voices
    // sets up sequencer
    // sets up filter
    // sets up FX chain
    // sets up Analysis
    // plays all voices
    // runs modulations
    // runs sequence
    
    // validate argument
    let gotit: boolean = ['all', 'osc', 'seq', 'FX'].includes(update); // falsification = terminates function
    !gotit && console.log('passed bad argument to update parameter in buildup function');
    update = 'all'; // force update
    
    // remove old data
    if (gotit) {
        breakdown();
    }

    // Update Data
    
    // macros
    if (gotit) {
        // always update macros data
        if (update === 'all' || update === 'osc' || update === 'seq' || update === 'FX') {
            if (!updateMacros()) {gotit = false};
        }
    }
    
    // oscillators
    if (gotit) {
        if (update === 'all' || update === 'osc') {
            const oscKeys: Array<string> = Object.keys(oscillators);
            if (oscKeys.length > 0) {
                for (const key of oscKeys) {
                    if (!updateOscillator(key)) {
                        gotit = false;
                        break;
                    }
                }
                // console.log('updated oscillators');
            } else {
                gotit = false;
                console.log('Failed to get oscillator keys during update');
            }
        }
    }

    // sequencers
    if (gotit) {
        if (update === 'all' || update === 'seq') {
            const seqKeys: Array<string> = Object.keys(sequencers);
            if (seqKeys.length > 0) {
                for (const key of seqKeys) {
                    if (!updateSequence(key)) {
                        gotit = false;
                        break;
                    }
                }
                // console.log('updated sequencer');
            } else {
                gotit = false;
                console.log('Failed to get sequencer keys during update');
            }
        }
    }

    // FX
    if (gotit) {
        if (update === 'all' || update === 'FX') {
            if (!updateFX()) {
                gotit = false;
            }
        }
    }

    // generate voices from data + setup new build

    if (gotit && playback) {

        // console.log(macros);
        // console.log(oscillators);
        // console.log(sequencers);
        // console.log(FXdata);

        // create nodes to control dry wet signal leveling of FX
        const dry: GainNode = audioContext.createGain(); // no FX processing
        const wet: GainNode = audioContext.createGain(); // FX processing

        // create endpoint node for FX metering at end of FX Chain
        const endFX: GainNode = audioContext.createGain();

        // iterate over every oscillator
        const oscKeys: Array<string> = Object.keys(oscillators);
        const seqKeys: Array<string> = Object.keys(sequencers);
        let seqKeyIndex: number = 0;
        let mutedOscillatorCount: number = 0;
        for (const key of oscKeys) {
    
            // collect oscillator properties
            const oscil: {[key:string]: any} = oscillators[key]; // each oscillator
            const oscVoic: number = oscil['oscVoices'];
            const oscFreq: number = oscil['freq'];
            const oscDetu: number = oscil['detune'];
            const oscVol: number = oscil['gain'];
            const oscDrive: number = oscil['drive'];
            const oscDriCh: string = oscil['driveCharacter'];
            const waveform: PeriodicWave = oscil['waveform'];

            if (oscVol === 0) {
                mutedOscillatorCount += 1;
            }
            
            // generator process route map
            // oscillator: voice > gain > waveshaper > makeup > sequencer    > gain > dry
            //             voice >      > preAnalyzer         > postAnalyzer        > seqAnalyzer
            //             voice >                                                  > startFX
            //             voice >
            
            // create gain node to apply pre gain value
            const gainNode: GainNode = audioContext.createGain();
            gainNode.gain.value = oscVoic === 0 ? 0 : oscVol / oscVoic; // set gain based on number of voices
            
            // create voices for oscilator
            for (let v = 0; v < oscVoic; v++) { // each oscillator
                // each voice from oscillator
                const osc: OscillatorNode = audioContext.createOscillator();
                // set waveform
                osc.setPeriodicWave(waveform);
                // set frequency
                osc.frequency.setValueAtTime(oscFreq, audioContext.currentTime);
                // set detune
                osc.detune.value = oscDetu/oscVoic * v;
                // connect each voice from the oscillator to pre gain node
                osc.connect(gainNode);
                // store pointer to oscillator in structure for global reference
                voices.push(osc);
            }

            // use compressor to control transient behavior
            const transient: DynamicsCompressorNode = audioContext.createDynamicsCompressor();
            transient.threshold.value = -100;
            transient.knee.value = 0;
            transient.ratio.value = 1;
            transient.attack.value = 0.250; // default 0.003
            transient.release.value = 0.250; // default 0.250
            gainNode.connect(transient);

            // pre-analysis (section meter)
            const preAnalyzer: AnalyserNode = audioContext.createAnalyser();
            // store in global structure
            analysis[key] = []; // initialize key for osc in structure
            analysis[key].push(preAnalyzer); // add node to array at key in structure
            transient.connect(preAnalyzer);

            // sigmoid curve waveshaper distortion
            const makeupGainNode: GainNode = audioContext.createGain();
            if (oscDrive > 0) {
                // build
                const waveshaper: WaveShaperNode = audioContext.createWaveShaper();
                const oversample: OverSampleType = '4x';
                const drive: number = oscDrive * macros['driveMult']; // apply drive multiplier macro (X0 - X6), max drive = 60
                let waveshaperCurve: Float32Array<ArrayBuffer>;
                if (oscDriCh === 'Logistic') {
                    waveshaperCurve = logistic(drive);
                } else if (oscDriCh === 'Serpentine') {
                    waveshaperCurve = serpentine(drive);
                } else if (oscDriCh === 'Gompertz') {
                    waveshaperCurve = gompertz(drive);
                } else {
                    // default to logistic if faulty string is provided
                    waveshaperCurve = logistic(drive);
                }
                waveshaper.curve = waveshaperCurve; // Higher number = sharper S-curve / more saturation
                waveshaper.oversample = oversample; // Reduces aliasing distortion artifacting
                // Calculate the power difference and set makeup gain value to a corrective factor
                // i = total input power  = integration of line with 1 to 1 slope between gain and amplitude
                // f = total output power = integration of the waveshaper curve
                // factor i multiplies to produce f by the factor: 1 + ((f - i)/i)
                // reciprocal of factor: 1/(1+(f-i)/i)

                // const referenceLine: Float32Array<ArrayBuffer> = linear();
                // const initialPower: number = meanSquare(referenceLine);

                // statistical method
                const initialPower: number = 1/3;
                const finalPower: number = meanSquare(waveshaperCurve);
                
                // use powers to calculate power factor for automatic gain makeup
                const powerFactor: number = 1 / (1 + ((finalPower - initialPower) / initialPower));
                makeupGainNode.gain.value = powerFactor;

                // route
                transient.connect(waveshaper);
                waveshaper.connect(makeupGainNode);

            } else {

                // bypass drive
                transient.connect(makeupGainNode);
                makeupGainNode.gain.value = 1;
            }
            
            // post-analysis (Gusto Meter)
            const postAnalyzer: AnalyserNode = audioContext.createAnalyser();
            analysis[key].push(postAnalyzer) // store in global structure
            makeupGainNode.connect(postAnalyzer);

            // get sequence data
            const seqOut: GainNode = audioContext.createGain();
            const seqID: string | undefined = seqKeys[seqKeyIndex];
            if (seqID) {
                const seqNode: BiquadFilterNode | boolean = setupSequencer(seqID, oscFreq, oscVoic, makeupGainNode);
                if (typeof seqNode !== "boolean") {
                    // route to dry and wet gain nodes for FX chain through sequencer
                    seqNode.connect(seqOut);
                } else { // sequencer setup failed => bypass
                    // route to dry and wet gain nodes for FX chain bypassing sequencer
                    console.log('sequencer setup failed');
                    makeupGainNode.connect(seqOut);
                }
            } else {
                // route to dry and wet gain nodes for FX chain bypassing sequencer
                console.log('sequencer not found during setup');
                makeupGainNode.connect(seqOut);
            }
            seqKeyIndex += 1;
            seqOut.connect(dry);
            seqOut.connect(wet);

            // Analysis post sequence
            const seqAnalyzer: AnalyserNode = audioContext.createAnalyser();
            analysis[key].push(seqAnalyzer) // store in global structure
            seqOut.connect(seqAnalyzer);
        }

        // FX Process Route Map
        // Dry                    > mix
        // wet > FX chain > endFX > mix

        // dry/wet control range : -50 - 50 => 0 - 2
        // control :   dry    :  wet
        // 1 - 2   :  .5 - 0  : .5 - 1
        // 0 - 1   :  1 - .5  : 0 - .5
        const DWC: number = FXdata['DryWet']; // Dry Wet Control
        const dryVal: number = DWC > 1 ? .5 - ((DWC - 1)/2)  : DWC < 1 ? .5 + (.5 - (DWC/2)) : 0.5; // store dry ammount
        const wetVal: number = DWC > 1 ? .5 + ((DWC - 1)/2)  : DWC < 1 ? .5 - (.5 - (DWC/2)) : 0.5; // store wet ammount

        // console.log(dryVal);
        // console.log(wetVal);
        // console.log(`muted: ${mutedOscillatorCount}`);
        
        // adjust initial gain values to prevent excessive signal summing
        // prevent division by zero
        dry.gain.value = oscKeys.length - mutedOscillatorCount === 0 ? 0 : dryVal / (oscKeys.length - mutedOscillatorCount);
        wet.gain.value = oscKeys.length - mutedOscillatorCount === 0 ? 0 : wetVal / (oscKeys.length - mutedOscillatorCount);
        
        // ensure level is not affected FX endpoint
        endFX.gain.value = 1;

        const mix: GainNode = audioContext.createGain(); // dry + FX endpoint
        const mixFactor: number = .5; // max value / (dry + endFX) = 1 / 2 = .5
        mix.gain.value = mixFactor;

        // before FX
        const preAnalysis: AnalyserNode = audioContext.createAnalyser();
        analysis['FX'] = []; // init key for osc in structure
        analysis['FX'].push(preAnalysis) // store in global structure
        
        // after FX
        const postAnalysis: AnalyserNode = audioContext.createAnalyser();
        analysis['FX'].push(postAnalysis) // store in global structure

        // dry signal
        const dryAnalysis: AnalyserNode = audioContext.createAnalyser();
        analysis['FX'].push(dryAnalysis); // store in global structure
        
        // route nodes
        wet.connect(preAnalysis); // pre analysis
        endFX.connect(mix); // add to mix
        endFX.connect(postAnalysis); // post analysis
        dry.connect(mix); // add to mix
        dry.connect(dryAnalysis); // dry analysis

        // FX Chain Route Map
        // wet > FM > AM > DDL > 3 Pass Parametric EQ > endFX

        // Frequency Modulation
        // collect properties
        const FMratio: number = FXdata['FM']['ratio'];
        const FMdepth: number = FXdata['FM']['depth'];
        const FMLFOfreq: number = FXdata['FM']['LFOFreq'];
        const FMLFOAmp: number = FXdata['FM']['LFOAmp'];
        setupFM(FMratio, FMdepth, FMLFOfreq, FMLFOAmp); // setup modulation source
        
        // Amplitude Modulation
        // collect properties
        const AMratio: number = FXdata['AM']['ratio'];
        const AMdepth: number = FXdata['AM']['depth'];
        const AMLFOfreq: number = FXdata['AM']['LFOFreq'];
        const AMLFOAmp: number = FXdata['AM']['LFOAmp'];
        const AM: GainNode = setupAM(wet, AMratio, AMdepth, AMLFOfreq, AMLFOAmp); // setup modulation source

        // Dynamic Delay Line
        // collect DDL properties
        const DDLDryLevel: number = FXdata['DDL']['dry']; // dry control
        const DDLWetLevel: number = FXdata['DDL']['wet']; // wet control
        const DDLFeedLevel: number = FXdata['DDL']['feed']; // feedback ammount (must be under 1 to decay)
        const DDLTimeLevel: number = FXdata['DDL']['time']; // seconds
        const DDL: AudioNode = setupDDL(AM, DDLDryLevel, DDLWetLevel, DDLFeedLevel, DDLTimeLevel);

        // 3 Pass Parametric Equalizer
        // input: AudioNode, b1: number, b2: number, b3: number, cutoff1: number, cutoff2: number, Q1: number, Q2: number
        // collect EQ properties
        const b1: number = FXdata['EQ']['b1']; // gain level
        const b2: number = FXdata['EQ']['b2']; // gain level
        const b3: number = FXdata['EQ']['b3']; // gain level
        const c1: number = FXdata['EQ']['c1']; // hertz
        const c2: number = FXdata['EQ']['c2']; // hertz
        const Q: number = FXdata['EQ']['Q']; // resonance at cutoff
        const EQ: AudioNode = setupEQ(DDL, b1, b2, b3, c1, c2, Q);

        // FX Chain Endpoint
        EQ.connect(endFX); // endFX > mix

        // wet.connect(endFX); // bypass FX chain

        // Master Process Route Map
        // cut > 3Comp > Master Gain > clamp > out

        // 3Comp: generator dynamics system
        // -12 dB - -3 dB total range before brickwall
        // 3X compressors affecting that range
        // 3X 3 dB ranges in total range
        //  -12 dB - -9 dB -- 1:1.1 ratio
        //      - comp1: applies 1/3 of 1:3 ratio
        //  -9 dB - -6 dB  -- 1:4 ratio
        //      - comp1: applies 2/3 of 1:3 ratio
        //      - comp2: applies 1/2 of 1:2 ratio
        //  -6 dB - -3 dB  -- 1.6 ratio
        //      - comp1: applies 3/3 of 1:3 ratio
        //      - comp2: applies 2/2 of 1:2 ratio
        //  -3 dB - 0 dB   -- 1:20 ratio
        //      - comp1: applies 3/3 of 1:3 ratio
        //      - comp2: applies 2/2 of 1:2 ratio
        //      - comp3: applies 1/1 of 1:3.4 ratio

        // compress to put dynamics on a curve
        const compressor: DynamicsCompressorNode = audioContext.createDynamicsCompressor();
        compressor.threshold.value = -12; // Start compressing at -12 dB
        compressor.knee.value = 9;        // 9 dB knee (stops at brickwall threshold)
        compressor.ratio.value = 3;       // 1:3 ratio
        compressor.attack.value = 0.05;   // 1:2 with release
        compressor.release.value = 0.25;   // slows release to bring up lower dynamics
        mix.connect(compressor);
        
        // soft limit before critical range
        const limiter: DynamicsCompressorNode = audioContext.createDynamicsCompressor();
        limiter.threshold.value = -6;    // limit at -9 dB
        limiter.knee.value = 3;          // 3 dB knee (full effect starts at beginning of critical range: -6 dB)
        limiter.ratio.value = 2;         // 1:2 ratio (soft limit)
        limiter.attack.value = 0.05;     // 1:1 with release
        limiter.release.value = 0.25;
        compressor.connect(limiter);
        
        // brickwall at maximum value
        const brickwall: DynamicsCompressorNode = audioContext.createDynamicsCompressor();
        brickwall.threshold.value = -2.8; // brickwall at -2.8 dB
        brickwall.knee.value = 0;         // 0 dB knee for immediate effect
        brickwall.ratio.value = 3.4;      // 1:3.4 ratio (brickwall limit when combined with other compressors)
        brickwall.attack.value = 0.003;   // allow peaks
        brickwall.release.value = 0.25;
        limiter.connect(brickwall);

        // master gain control
        const masterGainNode: GainNode = audioContext.createGain();
        masterGainNode.gain.value = Number(masterGain.value)/100;
        brickwall.connect(masterGainNode);
        
        // clamp for 0 dB hard-clipping peak-elimination
        const clampOut: AudioWorkletNode = clamp(masterGainNode);
        clampOut.connect(audioContext.destination);

        // output analysis
        const masterAnalysis: AnalyserNode = audioContext.createAnalyser();
        analysis['master'] = []; // initialize master analysis key
        analysis['master'].push(masterAnalysis) // store in global structure
        masterGainNode.connect(masterAnalysis);

    }

    // setup analysis

    if (gotit && playback) {
        if (analysisInitialized) {

            // console.log(analysis);

            const keys: Array<string> = Object.keys(analysis);
            for (let key of keys) {
                const nodeList: AnalyserNode[] | undefined = analysis[key];
                if (nodeList) {
                    // control which analyzers log data here
                    // analysis[keys[key]] = list of AnalyzerNodes
                    
                    // Analyzer Nodes
                    // generated ID key: pre analysis and post analysis for each oscillator
                    // 'FX' key : pre FX analysis and post FX analysis
                    // 'master' key:  master output analysis
    
                    if (key === 'master') {
                        const out: AnalyserNode | undefined = nodeList[0];
                        if (out) {
                            // send to peak meter
                            peakLevel(out, meterMaster, 'true-peak-container');
                            // send to RMS meter
                            RMSLevel(out, meterMaster, 'RMS-container');
                            // send to LUFS meter
                            LUFSLevel(out, meterMaster, 'LUFS-container');
                        }
                    } else if (key === 'FX') {
                        // distinguish pre from post
                        const pre: AnalyserNode | undefined = nodeList[0];
                        if (pre) { // before FX chain
                           // send to pre FX meter
                           RMSLevel(pre, meterFX, 'pre-peak-container');
                        }
    
                        const post: AnalyserNode | undefined = nodeList[1];
                        if (post) { // after FX chain
                            // send to post FX meter
                            RMSLevel(post, meterFX, 'post-peak-container');
                        }

                        const dry: AnalyserNode | undefined = nodeList[2];
                        if (dry) { // dry signal level
                            // send to Dry FX Meter
                            RMSLevel(dry, meterFX, 'dry-peak-container');
                        }
                    } else { // oscillator
                        // get oscillator
                        const meterID = oscillators[key]['meterID'];
                        const root: HTMLElement | null = document.getElementById(meterID);
                        if (root) {
                            // distinguish pre from post from seq
                            const pre: AnalyserNode | undefined = nodeList[0];
                            if (pre) { // before distortion
                                // send to section meter
                                peakLevel(pre, root, 'pre-peak-container');
                            }
        
                            const post: AnalyserNode | undefined = nodeList[1];
                            if (post) { // after distortion
                                // send to gusto meter
                                peakLevel(post, root, 'post-peak-container');
                            }
                            
                            const seq: AnalyserNode | undefined = nodeList[2];
                            if (seq) { // after sequencer
                                // send to wire meter
                                peakLevel(seq, root, 'seq-peak-container');
                            }
                        } else {
                            console.log('oscillator meter setup failed due to missing oscillator element');
                        }
                    }
                    
                }
            }
        }
        
        // play voices
        for (const voice of voices) {
            voice.start(audioContext.currentTime);
        }
        
        // start modulation sources
        for (const mod of mods) {
            mod.start(audioContext.currentTime);
        }
    }
};

// event functions
function sequencerEvent(event: Event): void {
    // determine functionality by target of event
    // console.log('seq event');
    const target = event.target as HTMLElement;
    if (event.type === 'click') { // clicks are for levelers
        const parent: HTMLElement | null = target.parentElement;
        if (parent) {
            // determine sequencer ID
            const seqID: string | undefined = parent.parentElement?.parentElement?.parentElement?.parentElement?.parentElement?.parentElement?.id;
            if (seqID) {
                // sequencer[seqID] == sequencer in which the event occured
    
                // leveler control
                if (parent.classList.contains('leveler-stage-style')) {
                    // is leveler control type
                    if (!target.classList.contains('level-style')) {
                        // not a repeated level
            
                        // determine leveler type
                        const leveler: HTMLElement | null = parent.parentElement;
                        if (leveler) {
                            if (leveler.classList.contains('amp-sequence-leveler-container')) {
                                // determine which stage is being leveled
                                const stageNum: number | undefined = Number(parent.classList[1]?.split('-')[1]);
                                const stage: number = stageNum === undefined ? 0 : stageNum;
    
                                // determine new level
                                const levelList: NodeListOf<Element> = parent.querySelectorAll('div');
                                let level: number = 0;
                                for (const el of levelList) {
                                    if (el === target) {
                                        // remove previous level
                                        parent.querySelector('.level-style')?.classList.remove('level-style');
                                        // add current level
                                        el.classList.add('level-style');
                                        break;
                                    } else {
                                        level += 1;
                                    }
                                }
    
                                // apply change to model
                                sequencers[seqID]['ampLvls'][stage] = level;
    
                                // play sound with change
                                buildup('seq');
                                
                            } else if (leveler.classList.contains('filt-sequence-leveler-container')) {
                                // determine which stage is being leveled
                                const stageNum: number | undefined = Number(parent.classList[1]?.split('-')[1]);
                                const stage: number = stageNum === undefined ? 0 : stageNum;
    
                                // determine new level
                                const levelList: NodeListOf<Element> = parent.querySelectorAll('div');
                                let level: number = 0;
                                for (const el of levelList) {
                                    if (el === target) {
                                        // remove previous level
                                        parent.querySelector('.level-style')?.classList.remove('level-style');
                                        // add current level
                                        el.classList.add('level-style');
                                        break;
                                    } else {
                                        level += 1;
                                    }
                                }
    
                                // apply change
                                sequencers[seqID]['filtLvls'][stage] = level;
                                
                                // play sound with change
                                buildup('seq');
                                
                            } else if (leveler.classList.contains('freq-sequence-leveler-container')) {
                                // determine which stage is being leveled
                                const stageNum: number | undefined = Number(parent.classList[1]?.split('-')[1]);
                                const stage: number = stageNum === undefined ? 0 : stageNum;
    
                                // determine new level
                                const levelList: NodeListOf<Element> = parent.querySelectorAll('div');
                                let level: number = 0;
                                for (const el of levelList) {
                                    if (el === target) {
                                        // remove previous level
                                        parent.querySelector('.level-style')?.classList.remove('level-style');
                                        // add current level
                                        el.classList.add('level-style');
                                        break;
                                    } else {
                                        level += 1;
                                    }
                                }
    
                                // apply change
                                sequencers[seqID]['freqLvls'][stage] = level;
    
                                // play sound with change
                                buildup('seq');
                            }
                        }
                    }
        
                }
    
            }
    
        }
    } else if (event.type === 'change') { // change is for sequence parameters
        // parametric leveler rerendering
        if (target.classList.contains('stages')) {
            // get seqID
            const seqID: string | undefined = target?.parentElement?.parentElement?.parentElement?.parentElement?.parentElement?.parentElement?.id;
            if (seqID) {
                // get common ancestor for control and container
                const wireEl: HTMLElement | null | undefined = target?.parentElement?.parentElement?.parentElement?.parentElement;
                if (wireEl === null || wireEl === undefined) {
                    console.log('failed to select leveler element during rerender');
                } else {
                    // select container elements
                    const containers: NodeListOf<Element> = wireEl.querySelectorAll('.leveler-layout');
                    // get sequence data
                    const targetInput: HTMLInputElement = target as HTMLInputElement;
                    const stages: number = Number(targetInput.value);
                    const levels: number = sequencers[seqID]['levels'];
                    // rerender levelers
                    for (const container of containers) {
                        renderLeveler(stages, levels, container);
                    }
                    // update all
                    buildup('seq');
                }
            } else {
                console.log('seqID not found during leveler rerender');
            }

        } else if (target.classList.contains('stage-levels')) {
            // get seqID
            const seqID: string | undefined = target?.parentElement?.parentElement?.parentElement?.parentElement?.parentElement?.parentElement?.id;
            if (seqID) {
                // get common ancestor for control and container
                const wireEl: HTMLElement | null | undefined = target?.parentElement?.parentElement?.parentElement?.parentElement;
                if (wireEl === null || wireEl === undefined) {
                    console.log('failed to select leveler element during rerender');
                } else {
                    // select container elements
                    const containers: NodeListOf<Element> = wireEl.querySelectorAll('.leveler-layout');
                    // get sequence data
                    const targetInput: HTMLInputElement = target as HTMLInputElement;
                    const stages: number =  sequencers[seqID]['stages'];
                    const levels: number = Number(targetInput.value);
                    // rerender levelers
                    for (const container of containers) {
                        renderLeveler(stages, levels, container);
                    }
                    // update all
                    buildup('seq');
                }
            } else {
                console.log('seqID not found during leveler rerender');
            }

        } else {
            buildup('seq');
        }
    }
};

function oscillatorEvent(event: Event): void {
    // determine functionality by target of event
    // console.log('osc event');
    const target = event.target as HTMLElement;
    if (event.type === 'input' && target.classList.contains('type')) {
        // waveform type change
        buildup('osc');
    } else if (event.type === 'input' && target.classList.contains('knob-input')) {
        // knob change
        buildup('osc');
    } else if (event.type === 'input' && target.classList.contains('harmonic-ratio')) {
        // harmonic ratio value set
        const element: HTMLInputElement | null | undefined = target.parentElement?.parentElement?.querySelector('.frequency');
        if (element !== null && element !== undefined) {
            const ratioElement = target as HTMLInputElement;
            const str: string = ratioElement.value;
            let ratio: number = 0;
            if (str === 'tonic-root') {
                ratio = 1;
            } else if (str === 'dim-2nd') {
                ratio = 2**(1/12);
            } else if (str === 'nat-2nd') {
                ratio = 2**(2/12);
            } else if (str === 'min-3rd') {
                ratio = 2**(3/12);
            } else if (str === 'maj-3rd') {
                ratio = 2**(4/12);
            } else if (str === 'nat-4th') {
                ratio = 2**(5/12);
            } else if (str === 'dim-5th') {
                ratio = 2**(6/12);
            } else if (str === 'nat-5th') {
                ratio = 2**(7/12);
            } else if (str === 'aug-5th') {
                ratio = 2**(8/12);
            } else if (str === 'nat-6th') {
                ratio = 2**(9/12);
            } else if (str === 'min-7th') {
                ratio = 2**(10/12);
            } else if (str === 'maj-7th') {
                ratio = 2**(11/12);
            } else if (str === 'tonic-octave') {
                ratio = 2;
            }
            element.value = `${ratio.toFixed(3)}`; // round to thousandths place
            element.dispatchEvent(new Event('input', {bubbles: true}));
        }
    } else if (target.classList.contains('amplitude') || target.classList.contains('drive') || target.classList.contains('drive-character') || target.classList.contains('frequency') || target.classList.contains('voices') || target.classList.contains('detune') || target.classList.contains('partials')) {
        // remainder
        buildup('osc');
    }
};


// extend window interface with electronAPI for IPC
interface Window {
    electronAPI: {
        msg: (channel: string, message: string) => void;
        res: (callback: (data: any) => void) => void;
        open: (callback: (type: string, data: string) => void) => void;
    }
};

// save routes
window.electronAPI.res((cmd) => {
    // test command 
    if (cmd === 'save-conductor' && macrosInitialized) {
        // collect preset data
        const c = {
            'driveMult': DMControl.value,
            'FortePiano': FPControl.value,
            'creciendo': CControl.value,
            'variance': VControl.value,
            'expressivity': EControl.value,
            'staccato': SControl.value,
            'legato': LControl.value,
            'tenuto': TControl.value
        };
        // package preset data
        const data: Array<Object> = [c];
        // convert to JSON string
        const json: string = JSON.stringify(data, null, 2);
        // send JSON back to main
        window.electronAPI.msg('save-conductor', json);

    } else if (cmd === 'save-orchestra' && oscillatorsInitialized) {
        // collect preset data
        const oscsNodeList: NodeListOf<Element> = document.querySelectorAll('.oscs');
        let o: {[key: string]: any} = {};
        for (const osc of oscsNodeList) {
            const oscGain: HTMLInputElement | null = osc.querySelector('.amplitude');
            const oscDriv: HTMLInputElement | null = osc.querySelector('.drive');
            const oscDrCh: HTMLInputElement | null = osc.querySelector('.drive-character');
            const oscVoic: HTMLInputElement | null = osc.querySelector('.voices');
            const oscFreq: HTMLInputElement | null = osc.querySelector('.frequency');
            const oscDetu: HTMLInputElement | null = osc.querySelector('.detune');
            const oscPart: HTMLInputElement | null = osc.querySelector('.partials');
            const oscType: HTMLInputElement | null = osc.querySelector('.type');
            if (oscGain && oscDriv && oscDrCh && oscVoic && oscFreq && oscDetu && oscPart && oscType) {
                o[osc.id] = {
                    'gain': oscGain.value,
                    'drive': oscDriv.value,
                    'driveCharacter': oscDrCh.value,
                    'oscVoices': oscVoic.value,
                    'freq': oscFreq.value,
                    'detune': oscDetu.value,
                    'wavePartials': oscPart.value,
                    'waveType': oscType.value,
                }
            }
        }
        // package preset data
        const data: Array<Object> = [o];
        // convert to JSON string
        const json: string = JSON.stringify(data, null, 2);
        // send JSON back to main
        window.electronAPI.msg('save-orchestra', json);
    
    } else if (cmd === 'save-circuit' && oscillatorsInitialized) {
        // collect preset data
        const seqsNodeList: NodeListOf<Element> = document.querySelectorAll('.seqs');
        let s: {[key: string]: any} = {};
        for (const seq of seqsNodeList) {
            const stagesEl: HTMLInputElement | null = seq.querySelector('.stages');
            const levelsEl: HTMLInputElement | null = seq.querySelector('.stage-levels');
            const seqRateEl: HTMLInputElement | null = seq.querySelector('.sequence-rate');
            const filterTypeEL: HTMLInputElement | null = seq.querySelector('.filter-type');
            const filterCutoffEL: HTMLInputElement | null = seq.querySelector('.filter-cutoff');
            const filterResonanceEl: HTMLInputElement | null = seq.querySelector('.filter-resonance');
            const ampModEl: HTMLInputElement | null = seq.querySelector('.amp-mod');
            const filtModEl: HTMLInputElement | null = seq.querySelector('.filt-mod');
            const freqModEl: HTMLInputElement | null = seq.querySelector('.freq-mod');
            const ampSeqLvlsContEl: HTMLElement | null = seq.querySelector('.amp-sequence-leveler-container');
            const filtSeqLvlsContEl: HTMLElement | null = seq.querySelector('.filt-sequence-leveler-container');
            const freqSeqLvlsContEl: HTMLElement | null = seq.querySelector('.freq-sequence-leveler-container');
            if (stagesEl && levelsEl && seqRateEl && filterTypeEL && filterCutoffEL && filterResonanceEl && ampModEl && filtModEl && freqModEl && ampSeqLvlsContEl && filtSeqLvlsContEl && freqSeqLvlsContEl) {
                // get sequence levels
                // collect Amp level from each stage
                // collect Filter level from each stage
                // collect Frequency level from each stage
                const ampLvlsStageList: NodeListOf<Element> = ampSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                const filtLvlsStageList: NodeListOf<Element> = filtSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                const freqLvlsStageList: NodeListOf<Element> = freqSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                let ampLvls: Array<number> = []; // store levels
                let filtLvls: Array<number> = []; // store levels
                let freqLvls: Array<number> = []; // store levels
                const stages: number = Number(stagesEl.value);
                const levels: number = Number(levelsEl.value);
                for (let stage = 0; stage < stages; stage++) { // number of stages should be equal between amp, filt, and freq
                    const ampStageLevelList: NodeListOf<Element> | undefined = ampLvlsStageList[stage]?.querySelectorAll('div');
                    const filtStageLevelList: NodeListOf<Element> | undefined = filtLvlsStageList[stage]?.querySelectorAll('div');
                    const freqStageLevelList: NodeListOf<Element> | undefined = freqLvlsStageList[stage]?.querySelectorAll('div');
                    // amp leveler
                    if (ampStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (ampStageLevelList[level]?.classList.contains('level-style') === true) {
                            ampLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        ampLvls.push(NaN);
                    }
                    // filter leveler
                    if (filtStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (filtStageLevelList[level]?.classList.contains('level-style') === true) {
                            filtLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        filtLvls.push(NaN);
                    }
                    // frequency leveler
                    if (freqStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (freqStageLevelList[level]?.classList.contains('level-style') === true) {
                            freqLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        freqLvls.push(NaN);
                    }
                }

                // append data to object
                s[seq.id] = {
                    'stages': stagesEl.value,
                    'levels': levelsEl.value,
                    'seqRate': seqRateEl.value,
                    'type': filterTypeEL.value,
                    'cutoff': filterCutoffEL.value,
                    'resonance': filterResonanceEl.value,
                    'ampMod': ampModEl.value,
                    'filtMod': filtModEl.value,
                    'freqMod': freqModEl.value,
                    'ampLvls': ampLvls,
                    'filtLvls': filtLvls,
                    'freqLvls': freqLvls
                }
            }
        }
        s['delta'] = seqDelta.value;
        s['rootFreq'] = rootFreq.value;
        // package preset data
        const data: Array<Object> = [s];
        // convert to JSON string
        const json: string = JSON.stringify(data, null, 2);
        // send JSON back to main
        window.electronAPI.msg('save-circuit', json);
    
    } else if (cmd === 'save-fx' && FXInitialized) {
        // collect preset data
        const f: Object = {
            'DryWet': DryWetFX.value,
            'delta': seqDelta.value,
            'EQ': {
                'b1': EQBandControl1.value,
                'b2': EQBandControl2.value,
                'b3': EQBandControl3.value,
                'c1': EQCutoffControl1.value,
                'c2': EQCutoffControl2.value,
                'Q': EQQControl.value
            },
            'DDL': {
                'dry': DDLDryControl.value,
                'wet': DDLWetControl.value,
                'feed': DDLFeedControl.value,
                'time': DDLTimeControl.value
            },
            'FM': {
                'ratio': fmRatioControl.value,
                'depth': fmDepthControl.value,
                'LFOFreq': fmLFOFreqControl.value,
                'LFOAmp': fmLFOAmpControl.value,
            },
            'AM': {
                'ratio': amRatioControl.value,
                'depth': amDepthControl.value,
                'LFOFreq': amLFOFreqControl.value,
                'LFOAmp': amLFOAmpControl.value,
            }
        };
        // package preset data
        const data: Array<Object> = [f];
        // convert to JSON string
        const json: string = JSON.stringify(data, null, 2);
        // send JSON back to main
        window.electronAPI.msg('save-fx', json);

    } else if (cmd === 'save-all' && macrosInitialized && oscillatorsInitialized && sequencersInitialized && FXInitialized) {
        // collect preset data

        // conductor
        const c = {
            'driveMult': DMControl.value,
            'FortePiano': FPControl.value,
            'creciendo': CControl.value,
            'variance': VControl.value,
            'expressivity': EControl.value,
            'staccato': SControl.value,
            'legato': LControl.value,
            'tenuto': TControl.value
        };
        
        // FX
        const f: Object = {
            'DryWet': DryWetFX.value,
            'delta': seqDelta.value,
            'EQ': {
                'b1': EQBandControl1.value,
                'b2': EQBandControl2.value,
                'b3': EQBandControl3.value,
                'c1': EQCutoffControl1.value,
                'c2': EQCutoffControl2.value,
                'Q': EQQControl.value
            },
            'DDL': {
                'dry': DDLDryControl.value,
                'wet': DDLWetControl.value,
                'feed': DDLFeedControl.value,
                'time': DDLTimeControl.value
            },
            'FM': {
                'ratio': fmRatioControl.value,
                'depth': fmDepthControl.value,
                'LFOFreq': fmLFOFreqControl.value,
                'LFOAmp': fmLFOAmpControl.value,
            },
            'AM': {
                'ratio': amRatioControl.value,
                'depth': amDepthControl.value,
                'LFOFreq': amLFOFreqControl.value,
                'LFOAmp': amLFOAmpControl.value,
            }
        };

        // orchestra (oscillators)
        const oscsNodeList: NodeListOf<Element> = document.querySelectorAll('.oscs');
        let o: {[key: string]: any} = {};
        for (const osc of oscsNodeList) {
            const oscGain: HTMLInputElement | null = osc.querySelector('.amplitude');
            const oscDriv: HTMLInputElement | null = osc.querySelector('.drive');
            const oscDrCh: HTMLInputElement | null = osc.querySelector('.drive-character');
            const oscVoic: HTMLInputElement | null = osc.querySelector('.voices');
            const oscFreq: HTMLInputElement | null = osc.querySelector('.frequency');
            const oscDetu: HTMLInputElement | null = osc.querySelector('.detune');
            const oscPart: HTMLInputElement | null = osc.querySelector('.partials');
            const oscType: HTMLInputElement | null = osc.querySelector('.type');
            if (oscGain && oscDriv && oscDrCh && oscVoic && oscFreq && oscDetu && oscPart && oscType) {
                o[osc.id] = {
                    'gain': oscGain.value,
                    'drive': oscDriv.value,
                    'driveCharacter': oscDrCh.value,
                    'oscVoices': oscVoic.value,
                    'freq': oscFreq.value,
                    'detune': oscDetu.value,
                    'wavePartials': oscPart.value,
                    'waveType': oscType.value,
                }
            }
        }

        // circuit (sequencers)
        const seqsNodeList: NodeListOf<Element> = document.querySelectorAll('.seqs');
        let s: {[key: string]: any} = {};
        for (const seq of seqsNodeList) {
            const stagesEl: HTMLInputElement | null = seq.querySelector('.stages');
            const levelsEl: HTMLInputElement | null = seq.querySelector('.stage-levels');
            const seqRateEl: HTMLInputElement | null = seq.querySelector('.sequence-rate');
            const filterTypeEL: HTMLInputElement | null = seq.querySelector('.filter-type');
            const filterCutoffEL: HTMLInputElement | null = seq.querySelector('.filter-cutoff');
            const filterResonanceEl: HTMLInputElement | null = seq.querySelector('.filter-resonance');
            const ampModEl: HTMLInputElement | null = seq.querySelector('.amp-mod');
            const filtModEl: HTMLInputElement | null = seq.querySelector('.filt-mod');
            const freqModEl: HTMLInputElement | null = seq.querySelector('.freq-mod');
            const ampSeqLvlsContEl: HTMLElement | null = seq.querySelector('.amp-sequence-leveler-container');
            const filtSeqLvlsContEl: HTMLElement | null = seq.querySelector('.filt-sequence-leveler-container');
            const freqSeqLvlsContEl: HTMLElement | null = seq.querySelector('.freq-sequence-leveler-container');
            if (stagesEl && levelsEl && seqRateEl && filterTypeEL && filterCutoffEL && filterResonanceEl && ampModEl && filtModEl && freqModEl && ampSeqLvlsContEl && filtSeqLvlsContEl && freqSeqLvlsContEl) {
                
                // get sequence levels
                // collect Amp level from each stage
                // collect Filter level from each stage
                // collect Frequency level from each stage
                const ampLvlsStageList: NodeListOf<Element> = ampSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                const filtLvlsStageList: NodeListOf<Element> = filtSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                const freqLvlsStageList: NodeListOf<Element> = freqSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                let ampLvls: Array<number> = []; // store levels
                let filtLvls: Array<number> = []; // store levels
                let freqLvls: Array<number> = []; // store levels
                const stages: number = Number(stagesEl.value);
                const levels: number = Number(levelsEl.value);
                for (let stage = 0; stage < stages; stage++) { // number of stages should be equal between amp, filt, and freq
                    const ampStageLevelList: NodeListOf<Element> | undefined = ampLvlsStageList[stage]?.querySelectorAll('div');
                    const filtStageLevelList: NodeListOf<Element> | undefined = filtLvlsStageList[stage]?.querySelectorAll('div');
                    const freqStageLevelList: NodeListOf<Element> | undefined = freqLvlsStageList[stage]?.querySelectorAll('div');
                    // amp leveler
                    if (ampStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (ampStageLevelList[level]?.classList.contains('level-style') === true) {
                            ampLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        ampLvls.push(NaN);
                    }
                    // filter leveler
                    if (filtStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (filtStageLevelList[level]?.classList.contains('level-style') === true) {
                            filtLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        filtLvls.push(NaN);
                    }
                    // frequency leveler
                    if (freqStageLevelList) { // get level from stage and store in array
                        for (let level = 0; level < levels; level++) { if (freqStageLevelList[level]?.classList.contains('level-style') === true) {
                            freqLvls.push(level);
                            break;
                        }}
                    } else { // preserve stage number index by NaN placeholder
                        freqLvls.push(NaN);
                    }
                }
                // append data to object
                s[seq.id] = {
                    'stages': stagesEl.value,
                    'levels': levelsEl.value,
                    'seqRate': seqRateEl.value,
                    'type': filterTypeEL.value,
                    'cutoff': filterCutoffEL.value,
                    'resonance': filterResonanceEl.value,
                    'ampMod': ampModEl.value,
                    'filtMod': filtModEl.value,
                    'freqMod': freqModEl.value,
                    'ampLvls': ampLvls,
                    'filtLvls': filtLvls,
                    'freqLvls': freqLvls
                }
            }
        }
        s['delta'] = seqDelta.value;
        s['rootFreq'] = rootFreq.value;

        // package preset data
        const data: Array<Object> = [c, f, o, s];
        // convert to JSON string
        const json: string = JSON.stringify(data, null, 2);
        // send JSON back to main
        window.electronAPI.msg('save-all', json);
    } else {
        console.error('save command not found');
    }
});

// open routes
window.electronAPI.open((data, dir) => {
    try {
        const directory: string = dir;
        const object: any = JSON.parse(data);
        if (directory === 'conductor') {
            // data objects
            const a: any | undefined = object[0]; // conductor
            if (a !== undefined) {
                // assign data from file

                // condcutor
                if (DMControl && FPControl && EControl && CControl && VControl && SControl && LControl && TControl) { // test element integrity

                    DMControl.value = a['driveMult']; // -10 - 30
                    FPControl.value = a['FortePiano']; // -10 - 30
                    CControl.value = a['creciendo']; // -10 - 10
                    VControl.value = a['variance']; // 1 - 10
            
                    // ARS Envelope macros
                    EControl.value = a['expressivity']; // -10 - 10
                    SControl.value = a['staccato']; // 10 - 100
                    LControl.value = a['legato']; // 10 - 100
                    TControl.value = a['tenuto']; // 10 - 100

                    // dispatch events
                    [DMControl, FPControl, EControl, CControl, VControl, SControl, LControl, TControl].forEach((element) => {
                        const inputEvent = new Event('input', {
                            bubbles: true,
                            cancelable: true
                        });
                        element.dispatchEvent(inputEvent);
                    });
            
                } else {
                    console.error('conductor display failed during preset load');
                }

            } else {
                console.error('data not found in open conductor');
            }

        } else if (directory === 'orchestra') {
            // unpack data object
            const c: any | undefined = object[0]; // orchestra
            if (c !== undefined) {
                // assign data from file

                // orchestra
                const oscsNodeList: NodeListOf<Element> = document.querySelectorAll('.oscs');
                const oscsKeys: Array<string> = Object.keys(c);
                let index: number = 0;
                for (const osc of oscsNodeList) {
                    const oscGain: HTMLInputElement | null = osc.querySelector('.amplitude');
                    const oscDriv: HTMLInputElement | null = osc.querySelector('.drive');
                    const oscDrCh: HTMLInputElement | null = osc.querySelector('.drive-character');
                    const oscVoic: HTMLInputElement | null = osc.querySelector('.voices');
                    const oscFreq: HTMLInputElement | null = osc.querySelector('.frequency');
                    const oscDetu: HTMLInputElement | null = osc.querySelector('.detune');
                    const oscPart: HTMLInputElement | null = osc.querySelector('.partials');
                    const oscType: HTMLInputElement | null = osc.querySelector('.type');
                    if (oscGain && oscDriv && oscDrCh && oscVoic && oscFreq && oscDetu && oscPart && oscType) {
                        // update parameters with preset data
                        const key: string | undefined = oscsKeys[index];
                        if (key !== undefined) {
                            const o = c[key];
                            oscGain.value = o.gain; // 0 - 99
                            oscDriv.value = o.drive; // 0 - 100, 0 == bypass
                            oscDrCh.value = o.driveCharacter; // gusto flavor
                            oscVoic.value = o.oscVoices; // 0 - 3, data adds 1 (plurals are additional voices to a first voice)
                            oscType.value = o.waveType; // waveform type
                            oscPart.value = `${o.wavePartials}`; // 4 - 4096, waveform partials
                            oscFreq.value = `${o.freq}`; // 20 - 20,000
                            oscDetu.value = `${o.detune}`; // -24 - 24
        
                            // dispatch events
                            [oscGain, oscDriv, oscDrCh, oscVoic, oscType, oscPart, oscFreq, oscDetu].forEach((element) => {
                                const inputEvent = new Event('input', {
                                    bubbles: true,
                                    cancelable: true
                                });
                                element.dispatchEvent(inputEvent);
                            });
                        } else {
                            console.error('oscillator data not found during preset load');
                        }
                    } else {
                        console.error('parameter elements not found during preset load');
                    }
                    index += 1;
                }

            } else {
                console.error('data not found in open orchestra');
            }

        } else if (directory === 'circuit') {
            // unpack data object
            const d: any | undefined = object[0]; // sequencers
            if (d !== undefined) {
                // assign data from file

                // Sequencers

                // macros
                seqDelta.value = d['delta'];
                rootFreq.value = d['rootFreq'];

                // dispatch events
                [seqDelta, rootFreq].forEach((element) => {
                    const inputEvent = new Event('input', {
                        bubbles: true,
                        cancelable: true
                    });
                    element.dispatchEvent(inputEvent);
                });
                const seqNodeList: NodeListOf<Element> = document.querySelectorAll('.seqs');
                const seqsKeys: Array<string> = Object.keys(d);
                let index: number = 0;
                for (const seq of seqNodeList) {
                    const stagesEl: HTMLInputElement | null = seq.querySelector('.stages');
                    const levelsEl: HTMLInputElement | null = seq.querySelector('.stage-levels');
                    const seqRateEl: HTMLInputElement | null = seq.querySelector('.sequence-rate');
                    const filterTypeEL: HTMLInputElement | null = seq.querySelector('.filter-type');
                    const filterCutoffEL: HTMLInputElement | null = seq.querySelector('.filter-cutoff');
                    const filterResonanceEl: HTMLInputElement | null = seq.querySelector('.filter-resonance');
                    const ampModEl: HTMLInputElement | null = seq.querySelector('.amp-mod');
                    const filtModEl: HTMLInputElement | null = seq.querySelector('.filt-mod');
                    const freqModEl: HTMLInputElement | null = seq.querySelector('.freq-mod');
                    const ampSeqLvlsContEl: HTMLElement | null = seq.querySelector('.amp-sequence-leveler-container');
                    const filtSeqLvlsContEl: HTMLElement | null = seq.querySelector('.filt-sequence-leveler-container');
                    const freqSeqLvlsContEl: HTMLElement | null = seq.querySelector('.freq-sequence-leveler-container');
                    
                    if (stagesEl && levelsEl && seqRateEl && filterTypeEL && filterCutoffEL && filterResonanceEl && ampModEl && filtModEl && freqModEl && ampSeqLvlsContEl && filtSeqLvlsContEl && freqSeqLvlsContEl) {
                        const key: string | undefined = seqsKeys[index];
                        if (key !== undefined) {
                            const s = d[key];
                            stagesEl.value = s.stages;
                            levelsEl.value = s.levels;
                            seqRateEl.value = s.seqRate;
                            filterTypeEL.value = s.type;
                            filterCutoffEL.value = s.cutoff;
                            filterResonanceEl.value = s.resonance;
                            ampModEl.value = s.ampMod;
                            filtModEl.value = s.filtMod;
                            freqModEl.value = s.freqMod;

                            // rerender levelers
                            const sequenceEl = document.getElementById(`${seq.id}`);
                            if (sequenceEl) {
                                const containers = sequenceEl.querySelectorAll('.leveler-layout');
                                for (const container of containers) {
                                    renderLeveler(Number(s.stages), Number(s.levels), container);
                                }
                            }

                            const ampList: NodeListOf<Element> = ampSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                            let i: number = 0;
                            ampList.forEach((stage: Element) => {
                                // remove current level
                                stage.querySelector('.level-style')?.classList.remove('level-style');
                                // get levels in stage
                                const stageLevels: NodeListOf<Element> = stage.querySelectorAll('div');
                                // select level in stage
                                stageLevels[s.ampLvls[i]]?.classList.add('level-style');
                                i += 1;
                            });

                            const filtList: NodeListOf<Element> = filtSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                            i = 0;
                            filtList.forEach((stage: Element) => {
                                // remove current level
                                stage.querySelector('.level-style')?.classList.remove('level-style');
                                // get levels in stage
                                const stageLevels: NodeListOf<Element> = stage.querySelectorAll('div');
                                // select level in stage
                                stageLevels[s.filtLvls[i]]?.classList.add('level-style');
                                i += 1;
                            });

                            const freqList: NodeListOf<Element> = freqSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                            i = 0;
                            freqList.forEach((stage: Element) => {
                                // remove current level
                                stage.querySelector('.level-style')?.classList.remove('level-style');
                                // get levels in stage
                                const stageLevels: NodeListOf<Element> = stage.querySelectorAll('div');
                                // select level in stage
                                stageLevels[s.freqLvls[i]]?.classList.add('level-style');
                                i += 1;
                            });

                            // dispatch events
                            [stagesEl, levelsEl, seqRateEl, filterTypeEL, filterCutoffEL, filterResonanceEl, ampModEl, filtModEl, freqModEl].forEach((element) => {
                                const inputEvent = new Event('input', {
                                    bubbles: true,
                                    cancelable: true
                                });
                                element.dispatchEvent(inputEvent);
                            });
                        } else {
                            console.error('circuit data not found during preset load');
                        }
                    } else {
                        console.error('circuit parameter not found during preset load');
                    }
                    index += 1;
                }

            } else {
                console.error('data not found in open circuit');
            }
        } else if (directory === 'fx') {
            // data objects
            const b: any | undefined = object[0]; // FX
            if (b !== undefined) {
                // assign data from file

                // FX
                if (DryWetFX && EQBandControl1 && EQBandControl2 && EQBandControl3 && EQCutoffControl1 && EQCutoffControl2 && EQQControl && DDLDryControl && DDLWetControl && DDLFeedControl && DDLTimeControl && fmRatioControl && fmDepthControl && fmLFOFreqControl && fmLFOAmpControl && amRatioControl && amLFOFreqControl && amLFOAmpControl) {
                    // main controls
                    DryWetFX.value = b['DryWet']; // -50 - 50
                    // EQ
                    EQBandControl1.value = b['EQ']['b1']; // 1 - 100
                    EQBandControl2.value = b['EQ']['b2']; // 1 - 100
                    EQBandControl3.value = b['EQ']['b3']; // 1 - 100
                    EQCutoffControl1.value = b['EQ']['c1']; // 100 - 20000
                    EQCutoffControl2.value = b['EQ']['c2']; // 100 - 20000
                    EQQControl.value = b['EQ']['Q']; // 1 - 100
                    // DDL
                    DDLDryControl.value = b['DDL']['dry']; // 0 - 100
                    DDLWetControl.value = b['DDL']['wet']; // 0 - 100
                    DDLFeedControl.value = b['DDL']['feed']; // 1 - 99 
                    DDLTimeControl.value = b['DDL']['time']; // 0 - 3000 milliseconds
                    // FM
                    fmRatioControl.value = b['FM']['ratio']; // 1 - 100
                    fmDepthControl.value = b['FM']['depth']; // 0 - 100
                    fmLFOFreqControl.value = b['FM']['LFOFreq']; // 1 - 100
                    fmLFOAmpControl.value = b['FM']['LFOAmp']; // 0 - 100
                    // AM
                    amRatioControl.value = b['AM']['ratio']; // 1 - 100
                    amDepthControl.value = b['AM']['depth']; // 0 - 100
                    amLFOFreqControl.value = b['AM']['LFOFreq']; // 1 - 100
                    amLFOAmpControl.value = b['AM']['LFOAmp']; // 0 - 100

                    // dispatch events
                    [DryWetFX, EQBandControl1, EQBandControl2, EQBandControl3, EQCutoffControl1, EQCutoffControl2, EQQControl, DDLDryControl, DDLWetControl, DDLFeedControl, DDLTimeControl, fmRatioControl, fmDepthControl, fmLFOFreqControl, fmLFOAmpControl, amRatioControl, amLFOFreqControl, amLFOAmpControl].forEach((element) => {
                        const inputEvent = new Event('input', {
                            bubbles: true,
                            cancelable: true
                        });
                        element.dispatchEvent(inputEvent);
                    });

                } else {
                    console.error('FX parameter not found during preset load');
                }

            } else {
                console.error('data not found in open FX');
            }
        
        } else if (directory === 'all') {
            // unpack data objects
            const a: any | undefined = object[0]; // conductor
            const b: any | undefined = object[1]; // FX
            const c: any | undefined = object[2]; // orchestra
            const d: any | undefined = object[3]; // circuit
            if (a !== undefined && b !== undefined && c !== undefined && d !== undefined) {
                // assign data from file

                // condcutor
                if (DMControl && FPControl && EControl && CControl && VControl && SControl && LControl && TControl) { // test element integrity

                    DMControl.value = a['driveMult']; // -10 - 30
                    FPControl.value = a['FortePiano']; // -10 - 30
                    CControl.value = a['creciendo']; // -10 - 10
                    VControl.value = a['variance']; // 1 - 10
            
                    // ARS Envelope macros
                    EControl.value = a['expressivity']; // -10 - 10
                    SControl.value = a['staccato']; // 10 - 100
                    LControl.value = a['legato']; // 10 - 100
                    TControl.value = a['tenuto']; // 10 - 100

                    // dispatch events
                    [DMControl, FPControl, EControl, CControl, VControl, SControl, LControl, TControl].forEach((element) => {
                        const inputEvent = new Event('input', {
                            bubbles: true,
                            cancelable: true
                        });
                        element.dispatchEvent(inputEvent);
                    });
            
                } else {
                    console.error('conductor display failed during preset load');
                }

                // orchestra
                const oscsNodeList: NodeListOf<Element> = document.querySelectorAll('.oscs');
                const oscsKeys: Array<string> = Object.keys(c);
                let index: number = 0;
                for (const osc of oscsNodeList) {
                    const oscGain: HTMLInputElement | null = osc.querySelector('.amplitude');
                    const oscDriv: HTMLInputElement | null = osc.querySelector('.drive');
                    const oscDrCh: HTMLInputElement | null = osc.querySelector('.drive-character');
                    const oscVoic: HTMLInputElement | null = osc.querySelector('.voices');
                    const oscFreq: HTMLInputElement | null = osc.querySelector('.frequency');
                    const oscDetu: HTMLInputElement | null = osc.querySelector('.detune');
                    const oscPart: HTMLInputElement | null = osc.querySelector('.partials');
                    const oscType: HTMLInputElement | null = osc.querySelector('.type');
                    if (oscGain && oscDriv && oscDrCh && oscVoic && oscFreq && oscDetu && oscPart && oscType) {
                        // update parameters with preset data
                        const key: string | undefined = oscsKeys[index];
                        if (key !== undefined) {
                            const o = c[key];
                            oscGain.value = o.gain; // 0 - 99
                            oscDriv.value = o.drive; // 0 - 100, 0 == bypass
                            oscDrCh.value = o.driveCharacter; // gusto flavor
                            oscVoic.value = o.oscVoices; // 0 - 3, data adds 1 (plurals are additional voices to a first voice)
                            oscType.value = o.waveType; // waveform type
                            oscPart.value = `${o.wavePartials}`; // 4 - 4096, waveform partials
                            oscFreq.value = `${o.freq}`; // 20 - 20,000
                            oscDetu.value = `${o.detune}`; // -24 - 24
        
                            // dispatch events
                            [oscGain, oscDriv, oscDrCh, oscVoic, oscType, oscPart, oscFreq, oscDetu].forEach((element) => {
                                const inputEvent = new Event('input', {
                                    bubbles: true,
                                    cancelable: true
                                });
                                element.dispatchEvent(inputEvent);
                            });
                        } else {
                            console.error('oscillator data not found during preset load');
                        }
                    } else {
                        console.error('parameter elements not found during preset load');
                    }
                    index += 1;
                }

                // circuit

                // macros
                seqDelta.value = d['delta'];
                rootFreq.value = d['rootFreq'];

                // dispatch events
                [seqDelta, rootFreq].forEach((element) => {
                    const inputEvent = new Event('input', {
                        bubbles: true,
                        cancelable: true
                    });
                    element.dispatchEvent(inputEvent);
                });
                const seqNodeList: NodeListOf<Element> = document.querySelectorAll('.seqs');
                const seqsKeys: Array<string> = Object.keys(d);
                index = 0;
                for (const seq of seqNodeList) {
                    const stagesEl: HTMLInputElement | null = seq.querySelector('.stages');
                    const levelsEl: HTMLInputElement | null = seq.querySelector('.stage-levels');
                    const seqRateEl: HTMLInputElement | null = seq.querySelector('.sequence-rate');
                    const filterTypeEL: HTMLInputElement | null = seq.querySelector('.filter-type');
                    const filterCutoffEL: HTMLInputElement | null = seq.querySelector('.filter-cutoff');
                    const filterResonanceEl: HTMLInputElement | null = seq.querySelector('.filter-resonance');
                    const ampModEl: HTMLInputElement | null = seq.querySelector('.amp-mod');
                    const filtModEl: HTMLInputElement | null = seq.querySelector('.filt-mod');
                    const freqModEl: HTMLInputElement | null = seq.querySelector('.freq-mod');
                    const ampSeqLvlsContEl: HTMLElement | null = seq.querySelector('.amp-sequence-leveler-container');
                    const filtSeqLvlsContEl: HTMLElement | null = seq.querySelector('.filt-sequence-leveler-container');
                    const freqSeqLvlsContEl: HTMLElement | null = seq.querySelector('.freq-sequence-leveler-container');
                    
                    if (stagesEl && levelsEl && seqRateEl && filterTypeEL && filterCutoffEL && filterResonanceEl && ampModEl && filtModEl && freqModEl && ampSeqLvlsContEl && filtSeqLvlsContEl && freqSeqLvlsContEl) {
                        const key: string | undefined = seqsKeys[index];
                        if (key !== undefined) {
                            const s = d[key];
                            stagesEl.value = s.stages;
                            levelsEl.value = s.levels;
                            seqRateEl.value = s.seqRate;
                            filterTypeEL.value = s.type;
                            filterCutoffEL.value = s.cutoff;
                            filterResonanceEl.value = s.resonance;
                            ampModEl.value = s.ampMod;
                            filtModEl.value = s.filtMod;
                            freqModEl.value = s.freqMod;

                            // rerender levelers
                            const sequenceEl = document.getElementById(`${seq.id}`);
                            if (sequenceEl) {
                                const containers = sequenceEl.querySelectorAll('.leveler-layout');
                                for (const container of containers) {
                                    renderLeveler(Number(s.stages), Number(s.levels), container);
                                }
                            }

                            const ampList: NodeListOf<Element> = ampSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                            let i: number = 0;
                            ampList.forEach((stage: Element) => {
                                // remove current level
                                stage.querySelector('.level-style')?.classList.remove('level-style');
                                // get levels in stage
                                const stageLevels: NodeListOf<Element> = stage.querySelectorAll('div');
                                // select level in stage
                                stageLevels[s.ampLvls[i]]?.classList.add('level-style');
                                i += 1;
                            });

                            const filtList: NodeListOf<Element> = filtSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                            i = 0;
                            filtList.forEach((stage: Element) => {
                                // remove current level
                                stage.querySelector('.level-style')?.classList.remove('level-style');
                                // get levels in stage
                                const stageLevels: NodeListOf<Element> = stage.querySelectorAll('div');
                                // select level in stage
                                stageLevels[s.filtLvls[i]]?.classList.add('level-style');
                                i += 1;
                            });

                            const freqList: NodeListOf<Element> = freqSeqLvlsContEl.querySelectorAll('.leveler-stage-style');
                            i = 0;
                            freqList.forEach((stage: Element) => {
                                // remove current level
                                stage.querySelector('.level-style')?.classList.remove('level-style');
                                // get levels in stage
                                const stageLevels: NodeListOf<Element> = stage.querySelectorAll('div');
                                // select level in stage
                                stageLevels[s.freqLvls[i]]?.classList.add('level-style');
                                i += 1;
                            });

                            // dispatch events
                            [stagesEl, levelsEl, seqRateEl, filterTypeEL, filterCutoffEL, filterResonanceEl, ampModEl, filtModEl, freqModEl].forEach((element) => {
                                const inputEvent = new Event('input', {
                                    bubbles: true,
                                    cancelable: true
                                });
                                element.dispatchEvent(inputEvent);
                            });
                        } else {
                            console.error('circuit data not found during preset load');
                        }
                    } else {
                        console.error('circuit parameter not found during preset load');
                    }
                    index += 1;
                }

                // FX
                if (DryWetFX && EQBandControl1 && EQBandControl2 && EQBandControl3 && EQCutoffControl1 && EQCutoffControl2 && EQQControl && DDLDryControl && DDLWetControl && DDLFeedControl && DDLTimeControl && fmRatioControl && fmDepthControl && fmLFOFreqControl && fmLFOAmpControl && amRatioControl && amLFOFreqControl && amLFOAmpControl) {
                    // main controls
                    DryWetFX.value = b['DryWet']; // -50 - 50
                    // EQ
                    EQBandControl1.value = b['EQ']['b1']; // 1 - 100
                    EQBandControl2.value = b['EQ']['b2']; // 1 - 100
                    EQBandControl3.value = b['EQ']['b3']; // 1 - 100
                    EQCutoffControl1.value = b['EQ']['c1']; // 100 - 20000
                    EQCutoffControl2.value = b['EQ']['c2']; // 100 - 20000
                    EQQControl.value = b['EQ']['Q']; // 1 - 100
                    // DDL
                    DDLDryControl.value = b['DDL']['dry']; // 0 - 100
                    DDLWetControl.value = b['DDL']['wet']; // 0 - 100
                    DDLFeedControl.value = b['DDL']['feed']; // 1 - 99 
                    DDLTimeControl.value = b['DDL']['time']; // 0 - 3000 milliseconds
                    // FM
                    fmRatioControl.value = b['FM']['ratio']; // 1 - 100
                    fmDepthControl.value = b['FM']['depth']; // 0 - 100
                    fmLFOFreqControl.value = b['FM']['LFOFreq']; // 1 - 100
                    fmLFOAmpControl.value = b['FM']['LFOAmp']; // 0 - 100
                    // AM
                    amRatioControl.value = b['AM']['ratio']; // 1 - 100
                    amDepthControl.value = b['AM']['depth']; // 0 - 100
                    amLFOFreqControl.value = b['AM']['LFOFreq']; // 1 - 100
                    amLFOAmpControl.value = b['AM']['LFOAmp']; // 0 - 100

                    // dispatch events
                    [DryWetFX, EQBandControl1, EQBandControl2, EQBandControl3, EQCutoffControl1, EQCutoffControl2, EQQControl, DDLDryControl, DDLWetControl, DDLFeedControl, DDLTimeControl, fmRatioControl, fmDepthControl, fmLFOFreqControl, fmLFOAmpControl, amRatioControl, amLFOFreqControl, amLFOAmpControl].forEach((element) => {
                        const inputEvent = new Event('input', {
                            bubbles: true,
                            cancelable: true
                        });
                        element.dispatchEvent(inputEvent);
                    });

                } else {
                    console.error('FX parameter not found during preset load');
                }

            } else {
                console.error('data not found in open all');
            }

        } else {
            console.error('open directory not found');
        }
    } catch (err) {
        console.error(err);
    }
});

// TESTING ELECTRONAPI
// DOM selections
// const btn1: HTMLElement | null = document.getElementById('btn1');
// // DOM manipulation
// if (btn1) {
//     btn1.addEventListener('click', () => {
//         const channel: string = 'btn1-channel';
//         const message: string = 'ipc renderer to main';
//         console.log(message);
//         window.electronAPI.msg(channel, message);
//         btn1.innerText = `clicked`;
//         btn1.style.color = '#ff0000';
//     });
// }

// look into tone.js: https://tonejs.github.io/
// channelCountMode, ConstantSourceNode, AudioBufferSourceNode


// test UI integrity, load processor modules, and setup listeners for user controls
let cache: ReturnType<typeof setTimeout> = setTimeout(() => {}, 0);
async function setup(): Promise<void> {

    // test GUI integrity and initialize data and setup control listeners

    // test UI integrity
    if (playBtn && stopBtn && breakerBtn && masterGain && seqDelta && masterTempo && masterMeasure && FPControl && DMControl && CControl && VControl && EControl && SControl && LControl && TControl && seq1 && seq2 && seq3 && osc1 && osc2 && osc3 && DryWetFX && rootFreq && EQBandControl1 && EQBandControl2 && EQBandControl3 && EQCutoffControl1 && EQCutoffControl2 && EQQControl && DDLDryControl && DDLWetControl && DDLFeedControl && DDLTimeControl && fmDepthControl && fmRatioControl && fmLFOAmpControl && fmLFOFreqControl && amDepthControl && amRatioControl && amLFOAmpControl && amLFOFreqControl && meterMaster && meterFX && meter1 && meter2 && meter3) {

        // load processor modules
        await getProcessorModules();

        // initialize structures
        initMacros();
        initFX();
        initOscillators();
        initSequencers();
        initAnalysis();

        // check correct initialization
        // console.log(macros);
        // console.log(oscillators);
        // console.log(sequencers);
        // console.log(FXdata);
        // console.log(analysis);

        // prevent control setup on failure to initialize
        if (!macrosInitialized || !oscillatorsInitialized || !sequencersInitialized || !FXInitialized || !analysisInitialized) {return};
        
        // setup listeners for user controls
        const latency: number = 40; // millisecs
        let listening: boolean = true;

        // playback controls

        // play
        playBtn.addEventListener('click', () => {
            if (listening) {
                clearTimeout(cache);
                cache = setTimeout(() => {
                    clearTimeout(cache);
                    listening = false;
                    playback = true;
                    buildup(); // don't listen until sound is done
                    listening = true;
                }, latency)
            }
        });

        // mute
        stopBtn.addEventListener('click', () => {
            if (listening) {
                clearTimeout(cache);
                cache = setTimeout(() => {
                    clearTimeout(cache);
                    listening = false;
                    breakdown(); // don't listen until breakdown is done
                    playback = false;
                    listening = true;
                }, latency)
            }
        });

        // reset
        breakerBtn.addEventListener('click', () => {window.location.reload()});
        
        // Oscillator events
        const oscsNodeList: NodeListOf<Element> = document.querySelectorAll('.oscs');
        if (oscsNodeList.length > 0) {
            for (const oscEl of oscsNodeList) {
                if (oscEl) {
                    ['input'].forEach((eventType) => {
                        oscEl.addEventListener(eventType, (event) => {
                            clearTimeout(cache);
                            cache = setTimeout(() => {
                                clearTimeout(cache);
                                listening = false;
                                oscillatorEvent(event);
                                listening = true;
                            }, latency);
                        });
                    })
                }
            }
        } else {
            console.error('oscillator elements not found during listener setup');
        }

        // Sequencer events
        const seqsNodeList: NodeListOf<Element> = document.querySelectorAll('.seqs');
        if (seqsNodeList.length > 0) {
            for (const seqEl of seqsNodeList) {
                if (seqEl) {
                    ['click', 'change'].forEach((eventType) => {
                        seqEl.addEventListener(eventType, (event) => {
                            // no added latency on gui events
                            listening = false;
                            sequencerEvent(event);
                            listening = true;
                        });
                    })
                }
            }
        } else {
            console.error('sequencer elements not found during listener setup');
        }

        // FX Chain
        [DryWetFX, EQBandControl1, EQBandControl2, EQBandControl3, EQCutoffControl1, EQCutoffControl2, EQQControl, DDLDryControl, DDLWetControl, DDLFeedControl, DDLTimeControl, fmDepthControl, fmRatioControl, fmLFOAmpControl, fmLFOFreqControl, amDepthControl, amRatioControl, amLFOAmpControl, amLFOFreqControl].forEach((element) => {
            element.addEventListener('input', () => {
                if (playback) {
                    clearTimeout(cache);
                    cache = setTimeout(() => {
                        clearTimeout(cache);
                        listening = false;
                        buildup('FX'); // don't listen until sound is done
                        listening = true;
                    }, latency)
                }
            })
        });

        // loose knobs
        [masterGain, seqDelta, rootFreq, masterTempo, masterMeasure, FPControl, DMControl, CControl, VControl, EControl, SControl, TControl, LControl].forEach((element) => {
            // controls master pan position
            element.addEventListener('input', () => {
                if (listening && playback) {
                    clearTimeout(cache);
                    cache = setTimeout(() => {
                        clearTimeout(cache);
                        listening = false;
                        buildup(); // don't listen until sound is done
                        listening = true;
                    }, latency);
                }
            })
        });
        

    } else {
        console.error('Element Integrity Degraded during listener setup');
    }
};
setup();


// knob UI logic

// general knob parameters
const minDeg: number = -135; // Left rotation bound
const maxDeg: number = 135;  // Right rotation bound
const degRange: number = Math.abs(maxDeg - minDeg); // range of degree
const knobSensitivity = .75; // Change value scale speed here, scalar

// Updates visual CSS variable rotation
function renderKnob(degree: number, ID: string): void {
    // Dynamically set rotation variable 
    const input: HTMLInputElement | null = document.getElementById(ID) as HTMLInputElement;
    if (input === null) return;
    // get knob from input
    const knob: HTMLElement | null | undefined = input.parentElement?.querySelector('.knob-dial');
    if (knob === null || knob === undefined) return;
    knob.style.setProperty('--knob-rotation', `${degree}deg`);
};

function percentPosition(initVal: number, minVal: number, maxVal: number, unitVal: number, positions: number): number {
    // calculates percent position for conversion of distance into degree
    let percPos: number = 0;
    for (let i = minVal; i < maxVal + 1; i = i + unitVal) {
        if (initVal === i) {
            percPos = i/positions;
            break;
        }
    }
    return percPos;
};

// Initialize knob state on load
knobs.forEach((container) => {

    // Change:  control change       => value change     => Position change  => degree change
    // Range:   element Y dimension  => minVal - maxVal  => 0 - 100          => minDeg - maxDeg
    // Unit:    pixels per second    => value unit       => percentage       => degree

    // knob-specific properties
    const input = container.querySelector('input') as HTMLInputElement;
    const ID: string = input.id;
    const maxVal: number = Number(input.max);
    const minVal: number = Number(input.min);
    const unitVal: number = input.hasAttribute('step') ? Number(input.step) : 1; // value unit
    const positions: number = Math.abs(maxVal - minVal); // number of knob positions / unitval
    
    // get initial position
    const percPos: number = percentPosition(Number(input.value), minVal, maxVal, unitVal, positions);

    // render initial degree for knob
    if (minVal >= 0) {
        renderKnob(Math.max(minDeg, Math.min(maxDeg, percPos * degRange + minDeg)), input.id);
    } else {
        renderKnob(Math.max(minDeg, Math.min(maxDeg, percPos * degRange)), input.id);
    }

    // setup listeners for each knob
    const knob: HTMLElement | null = container.querySelector('.knob-dial');
    if (knob) {

        // knob variables
        let isDragging: boolean = false;
        let startY: number = 0;
        let startVal: number = 0;
        let Ts: DOMHighResTimeStamp; // time of drag start
        let Ti: DOMHighResTimeStamp; // time from last drag event

        // set one/zero on double click
        knob.addEventListener('dblclick', (event: Event) => {
            const target = event.target as HTMLElement;
            let numPos: number;
            if (target.classList.contains('on-dbl-mid')) {
                numPos = Math.ceil(Math.abs(maxVal - minVal)/2); // ceiling of half of the range
            } else if (target.classList.contains('on-dbl-min')) { // set to minimum
                numPos = minVal;
            } else if (target.classList.contains('on-dbl-max')) { // set to maximum
                numPos = maxVal;
            } else if (target.classList.contains('on-dbl-220')) { // root frequency special value
                numPos = 220;
            } else { // default to 0
                numPos = 0;
            }

            // percentage position
            const percPos: number = percentPosition(numPos, minVal, maxVal, unitVal, positions);

            // use percentage position to calculate amount of knob position rotation for render
            let Degree: number;
            if (minVal >= 0) {
                Degree = Math.max(minDeg, Math.min(maxDeg, percPos * degRange + minDeg));
            } else {
                Degree = Math.max(minDeg, Math.min(maxDeg, percPos * degRange));
            }

            // render knob to default degree
            input.value = numPos.toString();
            renderKnob(Degree, ID);
        });
        
        // mouse drag detection
        knob.addEventListener('mousedown', (e) => {
            // console.log('mouse drag start');
            Ts = Ti = performance.now(); // drag start and last drag event are the same on first event
            startY = e.clientY;
            startVal = Number(input.value);
            isDragging = true;
            document.body.style.userSelect = 'none'; // Prevent highlighting page text
        });

        // mouse drag behavior
        container.addEventListener('mousemove', (e) => {
            if (!isDragging) return; // prevent
            // console.log('mouse dragging');

            // space (pixels)
            const endY: number = e.clientY;
            const dY = startY - endY; // +/- Y displacement in pixels
            
            // time (seconds)
            const Tf: DOMHighResTimeStamp = performance.now(); // final time
            const T: number = Math.max(.5, Math.min(2, (Tf - Ti) / 1000)); // min-maxed duration in seconds between mouse drag events
            
            // update for future calculation
            Ti = Tf;

            // velocity (pixels/second)
            // const v: number = dY / T;

            // position (unit value)
            // const H: number = container.offsetHeight; // total height of listened element (pixels)
            const ppp: number = 10; // number of pixels per position
            // const diff: number = Math.floor(dY / ppp / T * knobSensitivity); // without acceleration
            const diff: number = Math.floor(dY / ppp * knobSensitivity); // without acceleration
            const dPos: number = diff * unitVal; // pixels/second * position/pixel = positions/second

            const initVal: number = Number(input.value); // update initial value
            const numPos: number = Math.max(minVal, Math.min(maxVal, initVal + dPos)); // position number: minVal to maxVal

            // percentage position
            const percPos: number = percentPosition(initVal, minVal, maxVal, unitVal, positions);

            // use percentage position to calculate amount of knob position rotation for render
            let Degree: number;
            if (minVal >= 0) {
                Degree = Math.max(minDeg, Math.min(maxDeg, percPos * degRange + minDeg));
            } else {
                Degree = Math.max(minDeg, Math.min(maxDeg, percPos * degRange));
            }
            
            // render with new degree
            input.value = numPos.toString();
            renderKnob(Degree, ID);

        });

        // mouse drag end event
        ['mouseup', 'mouseleave'].forEach((eventType: string) => {
            container.addEventListener(eventType, () => {
                // console.log('mouse drag end');
                // dispatch input event to trigger update
                if (isDragging) {
                    input.dispatchEvent(new Event('input', {bubbles: true}));
                };
                isDragging = false;
                document.body.style.userSelect = 'auto';
            });
        });

        // sync visual dial if user decides to manually type a number into the input field or use arrows
        input.addEventListener('input', (e: Event) => {
            // console.log('input on knob');
            const event: HTMLInputElement = e.target as HTMLInputElement; // typecast EventTarget type into HTMLInputElement
            const numPos = Math.max(minVal, Math.min(maxVal, Number(event.value)));

            // percentage position
            const percPos: number = percentPosition(Number(input.value), minVal, maxVal, unitVal, positions);

            // use percentage position to calculate amount of knob position rotation for render
            let Degree: number;
            if (minVal >= 0) {
                Degree = Math.max(minDeg, Math.min(maxDeg, percPos * degRange + minDeg));
            } else {
                Degree = Math.max(minDeg, Math.min(maxDeg, percPos * degRange));
            }
            
            // render with new degree
            input.value = numPos.toString();
            renderKnob(Degree, ID);

        });

    } else {
        console.log('knob listeners disconnected');
    }
});
