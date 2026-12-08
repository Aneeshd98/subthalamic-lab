export type Tool = 'lead' | 'sensing' | 'spectrum' | 'bursts' | 'movement' | 'stim' | 'adaptive' | 'review' | 'chronic' | 'tremor' | 'directional' | 'recording' | 'ultrasound' | 'seizures' | 'detector' | 'responsive' | 'longterm'
export type ModuleId = 'sensing' | 'beta' | 'bursts' | 'stim' | 'programming' | 'adaptive' | 'beyond' | 'epilepsy'

export interface Reading {
  title: string
  url: string
}
export interface Lesson {
  id: string
  title: string
  intro: string
  explain: string[]
  steps: string[]
  tools: Tool[]
  task: string
  options: string[]
  correct: number
  /** Why each wrong option is wrong, aligned with options; the correct one is ''. */
  why: string[]
  feedback: string
  hint: string
  sources: Reading[]
  /** The module practical sits on this lesson (default: the last). */
  practical?: boolean
  /** A prediction the learner commits to before running the experiment, revealed afterwards. */
  predict?: { question: string; options: string[]; answer: number; reveal: string }
  /** The condition this lesson's virtual patient has (default: Parkinson’s disease). */
  disorder?: 'pd' | 'dystonia' | 'tremor' | 'epilepsy'
}
export interface CourseModule {
  id: ModuleId
  title: string
  summary: string
  lessons: Lesson[]
}

const pubmed = (title: string): Reading => ({
  title,
  url: 'https://pubmed.ncbi.nlm.nih.gov/?term=' + encodeURIComponent(title),
})
const read = {
  brown: pubmed(
    "Oscillatory nature of human basal ganglia activity: relationship to the pathophysiology of Parkinson's disease",
  ),
  kuhn2006: pubmed(
    "Reduction in subthalamic 8-35 Hz oscillatory activity correlates with clinical improvement in Parkinson's disease",
  ),
  kuhn2004: pubmed('Event-related beta desynchronization in human subthalamic nucleus correlates with motor performance'),
  burstsMed: pubmed("Beta burst dynamics in Parkinson's disease OFF and ON dopaminergic medication"),
  burstsAdbs: pubmed("The modulatory effect of adaptive deep brain stimulation on beta bursts in Parkinson's disease"),
  little: pubmed('Adaptive deep brain stimulation in advanced Parkinson disease'),
  fooof: pubmed('Parameterizing neural power spectra into periodic and aperiodic components'),
  neumann: pubmed('Toward Electrophysiology-Based Intelligent Adaptive Deep Brain Stimulation for Movement Disorders'),
  percept: pubmed('Device profile of the percept PC deep brain stimulation system'),
  arlotti: pubmed('Eight-hours adaptive deep brain stimulation in patients with Parkinson disease'),
  volkmann: pubmed('Introduction to the programming of deep brain stimulators'),
  shortPulse: pubmed('Short pulse width widens the therapeutic window of subthalamic neurostimulation'),
  vta: pubmed('Patient-specific analysis of the volume of tissue activated during deep brain stimulation'),
  dystonia: pubmed('Pallidal activity in dystonia: oscillatory local field potentials'),
  dystoniaTheta: pubmed('Theta-alpha oscillations characterize emotional and motor dysfunction in dystonia'),
  tremor: pubmed('Essential tremor: local field potentials in the thalamus'),
  rassoulou: pubmed("Exploring the electrophysiology of Parkinson's disease with magnetoencephalography and deep brain recordings"),
  tinkhauser: pubmed('Directional local field potentials: A tool to optimize deep brain stimulation'),
  fus: pubmed('A Randomized Trial of Focused Ultrasound Thalamotomy for Essential Tremor'),
  sante: pubmed('Electrical stimulation of the anterior nucleus of thalamus for treatment of refractory epilepsy'),
  santeLong: pubmed('Long-term efficacy and safety of thalamic stimulation for drug-resistant partial epilepsy'),
  rns: pubmed('Responsive cortical stimulation for the treatment of medically intractable partial epilepsy'),
  rnsNine: pubmed('Nine-year prospective efficacy and safety of brain-responsive neurostimulation for focal epilepsy'),
  adaptPd: pubmed('Long-Term Personalized Adaptive Deep Brain Stimulation in Parkinson Disease: A Nonrandomized Clinical Trial'),
}

export const modules: CourseModule[] = [
  {
    id: 'sensing',
    title: 'Leads and sensing',
    summary: 'Follow a voltage from the subthalamic nucleus to a pair of lead contacts.',
    lessons: [
      {
        id: 'lead-anatomy',
        title: 'Where the lead sits',
        intro: 'Meet the virtual patient: one lead in each subthalamic nucleus, four contacts per lead.',
        explain: [
          'In Parkinson’s disease, DBS leads are often placed in the subthalamic nucleus (STN). Its dorsolateral part is the motor region, where pathological beta activity tends to be strongest. Each lead in this lab has four ring contacts, 1.5 mm long with 0.5 mm gaps, numbered 0 (deepest) to 3.',
          'A local field potential (LFP) is the summed electrical activity of many nearby neurons, mostly synaptic currents. STN LFPs are small, typically a few microvolts (µV), much smaller than the stimulation pulses delivered through the same lead.',
        ],
        steps: [
          'Look at the lead diagram. Find contact 0 at the tip and contact 3 nearest the top.',
          'The trace panel shows sandwich pairs such as L 0–2: contact 0 minus contact 2 on the left lead.',
          'Switch Montage to Monopolar. Each contact is now compared with the implant case in the chest. Compare the size of these signals with the pairs.',
        ],
        tools: ['lead', 'sensing'],
        task: 'Which contact sits deepest in the brain?',
        options: ['Contact 3', 'Contact 0', 'They are all at the same depth'],
        correct: 1,
        why: [
          'Contact 3 is the highest contact, nearest the top of the lead. Numbering starts at the tip.',
          '',
          'The contacts are spaced along the lead, 2 mm apart centre to centre, so each sits at a different depth.',
        ],
        feedback: 'Contacts are numbered from the tip upward, so contact 0 is the deepest (most ventral) contact.',
        hint: 'The numbering starts at the tip of the lead.',
        sources: [read.brown, read.percept],
      },
      {
        id: 'bipolar-sensing',
        title: 'Why record between contacts',
        intro: 'A contact referenced to the case picks up everything in between. Two neighbouring contacts mostly share it.',
        explain: [
          'In a monopolar recording, each contact is compared with the implant case. Activity that reaches both contacts of a pair almost equally, such as distant brain activity, slow drift and the heartbeat, appears large there.',
          'A bipolar recording subtracts two neighbouring contacts. Whatever they share cancels, leaving the local difference. This is why sensing-enabled systems record between contacts, and why the heartbeat (ECG) seen from a chest-mounted case largely disappears in a bipolar pair.',
        ],
        steps: [
          'Set Montage to Monopolar. In the sensing panel, compare the ECG witness with the regular spikes on the traces.',
          'Switch back to Sandwich pairs. Does the cardiac spike survive the subtraction?',
          'Turn ECG pickup off and on to confirm which deflections came from the heart.',
        ],
        tools: ['sensing', 'lead'],
        predict: {
          question: 'When you switch from Monopolar to Sandwich pairs, what will happen to the regular cardiac spikes?',
          options: [
            'They will mostly disappear',
            'They will grow larger',
            'They will stay the same size',
          ],
          answer: 0,
          reveal: 'The spikes mostly vanish. The heart reaches both contacts of a pair almost equally, and a shared signal cancels in a subtraction.',
        },
        task: 'The heartbeat is large in every monopolar contact but almost absent in L 0–2. Why?',
        options: [
          'The heart signal reaches both contacts nearly equally and cancels in the subtraction',
          'The heart stops beating during bipolar recording',
          'Bipolar recordings filter out all frequencies below 100 Hz',
        ],
        correct: 0,
        why: [
          '',
          'The heart keeps beating: the ECG witness shows it throughout. What changes is the subtraction, not the heart.',
          'A bipolar pair keeps low frequencies, including beta at 13–35 Hz. Cardiac pickup disappears because both contacts share it, not because of a filter.',
        ],
        feedback:
          'A common input cancels in a difference. Only the small difference between the two contacts’ cardiac pickup remains.',
        hint: 'Think about what a subtraction does to a signal that is the same on both inputs.',
        sources: [read.percept, read.neumann],
      },
      {
        id: 'find-beta-contacts',
        title: 'Find the beta contacts',
        intro: 'The pair with the most beta tells you where the motor STN meets the lead.',
        explain: [
          'Beta activity (roughly 13–35 Hz) is generated within the motor STN. Two contacts both inside the generator, or both outside it, see similar signals, so their difference is small. A pair that straddles the edge of the beta region shows the largest bipolar beta.',
          'Clinicians use this kind of contact survey to help choose which contact to stimulate. Here, the true edge of the beta region is hidden until you reveal it, and each new virtual patient has a different one.',
        ],
        steps: [
          'Keep medication OFF, stimulation off and the patient at rest.',
          'Set Montage to Adjacent pairs and click each left pair (L 0–1, L 1–2, L 2–3) to read its beta power in the spectrum panel.',
          'Decide which pair straddles the beta region, then reveal it on the lead diagram to check.',
        ],
        tools: ['spectrum', 'lead'],
        task: 'Adjacent pair 1–2 shows a clear beta peak while 0–1 and 2–3 show almost none. Where is the edge of the beta generator most likely to be?',
        options: ['Below contact 0', 'Between contacts 1 and 2', 'Above contact 3'],
        correct: 1,
        why: [
          'If the edge were below contact 0, all four contacts would sit outside the generator together, and every pair would show little beta.',
          '',
          'If the edge were above contact 3, all four contacts would sit inside the generator. They would see similar beta, so every pair’s difference would be small.',
        ],
        feedback:
          'Contacts 0 and 1 share the generator and 2 and 3 share its absence. The difference is largest across the edge between 1 and 2.',
        hint: 'A bipolar pair is large where its two contacts see different things.',
        sources: [read.brown, read.kuhn2006],
        practical: true,
      },
      {
        id: 'directional-sensing',
        title: 'Directional leads',
        intro: 'Segmented contacts split a ring into three directions, so you can ask where around the lead the beta comes from.',
        explain: [
          'A ring contact wraps all the way round the lead, so it averages every direction. Directional leads split the middle two levels into three segments, here a, b and c, 120° apart. A segment that faces the beta generator sees more of it than one facing away.',
          'Comparing segments takes care. Against the implant case, every segment also picks up the heartbeat and distant activity, which can swamp a directional difference. Comparing each segment with the average of its own level removes what the three share, so the directional part stands out. In studies of directional recordings, the segment with the most beta often matched the direction that worked best for stimulation.',
          'In this lab, segment a faces anterior, b posterolateral and c posteromedial. In a real patient, the lead’s rotation must first be confirmed on imaging before a segment’s direction can be trusted.',
        ],
        steps: [
          'In the directional sensing panel, set Lead to Directional. Levels 1 and 2 now record from three segments each.',
          'Keep medication OFF, stimulation off and the patient at rest, and wait 8 seconds.',
          'Compare the grey bars (each segment against the case) with the wedges (each segment against its level’s average). Which segment points toward the beta?',
          'Reveal the β region to compare the estimate with the true direction, in the panel and on the 3D lead. Then try a new patient.',
        ],
        tools: ['directional', 'lead'],
        task: 'Against the case, the three segments of a level show almost the same beta power. Against their level’s average, one clearly stands out. Why?',
        options: [
          'The heartbeat and far-field activity reach all three segments equally. They swamp the difference against the case but cancel against the level average',
          'Segments facing away from the generator record nothing at all',
          'Referencing to the case filters out the beta band',
        ],
        correct: 0,
        why: [
          '',
          'Segments facing away still record beta, only less of it. If they recorded nothing, the against-the-case bars would differ a lot.',
          'The case reference filters nothing: each segment against the case still contains its beta. The problem is what is added on top of it.',
        ],
        feedback:
          'Shared signals add the same power to every segment, so the ratios between segments shrink. Subtracting the level’s average removes what is shared and leaves what differs by direction.',
        hint: 'Think about what the three segments of one level have in common, and what removes it.',
        sources: [read.tinkhauser, read.percept],
      },
    ],
  },
  {
    id: 'beta',
    title: 'Beta and medication',
    summary: 'Read an LFP spectrum and measure how levodopa changes beta power.',
    lessons: [
      {
        id: 'read-spectrum',
        title: 'Read an LFP spectrum',
        intro: 'Power spectral density shows how signal power spreads across frequencies.',
        explain: [
          'The spectrum panel plots power spectral density in µV²/Hz on a logarithmic axis. LFP spectra fall with frequency, a smooth aperiodic (1/f-like) background. Oscillations appear as peaks above it. In Parkinson’s disease OFF medication, STN LFPs often show a peak in the beta band, here 13–35 Hz.',
          'Band power is the area under the spectrum over a band, in µV². It includes the background beneath the peak, so a rise in band power is not proof of a new oscillation unless a peak stands out.',
        ],
        steps: [
          'Select L 0–2 by clicking its trace. Read the beta peak frequency in the spectrum panel.',
          'Compare the right side (R 0–2). Each side of a virtual patient has its own peak frequency.',
          'Change the analysis window from 4 s to 16 s and watch the spectrum become smoother.',
        ],
        tools: ['spectrum'],
        task: 'A spectrum rises smoothly toward low frequencies and has a narrow bump at 21 Hz. Which part is the beta oscillation?',
        options: ['The smooth rise toward low frequencies', 'The narrow bump at 21 Hz', 'The highest point on the plot'],
        correct: 1,
        why: [
          'The smooth rise is the aperiodic background found in every recording. An oscillation shows as a peak above that background.',
          '',
          'The highest point is usually at the lowest frequencies, where the background is largest. A peak above its surroundings marks an oscillation, not height alone.',
        ],
        feedback: 'The bump above the aperiodic background is the oscillation. The low-frequency rise is the background itself.',
        hint: 'Separate the smooth background from what stands above it.',
        sources: [read.fooof, read.brown],
      },
      {
        id: 'levodopa-beta',
        title: 'Levodopa and beta',
        intro: 'Give the virtual patient levodopa and measure what happens to the beta peak.',
        explain: [
          'Dopaminergic medication reduces STN beta activity, and the size of that reduction has been linked to improvement in slowness and rigidity. In people the change develops over tens of minutes. This lab compresses it into about 10 seconds.',
          'A fair comparison uses the same contact pair, the same window length and settled states: wait until the medication effect has stabilized before capturing.',
        ],
        steps: [
          'With medication OFF and at rest, select L 0–2 and choose Capture OFF. This stores the last 20 seconds.',
          'Switch medication ON. Wait at least 15 seconds, then choose Capture ON with the same pair selected.',
          'Compare the two beta powers shown under the captures.',
        ],
        tools: ['spectrum'],
        predict: {
          question: 'What will levodopa do to resting STN beta power?',
          options: [
            'Raise it',
            'Leave it unchanged',
            'Lower it',
          ],
          answer: 2,
          reveal: 'Beta power falls ON levodopa, and long, large beta bursts become shorter.',
        },
        task: 'Why wait before capturing the ON window?',
        options: [
          'So the medication effect has settled and the window reflects one state',
          'The amplifier needs time to warm up',
          'Beta only exists 15 seconds after any change',
        ],
        correct: 0,
        why: [
          '',
          'The recording runs continuously and needs no warm-up. The wait is about the patient’s state, not the equipment.',
          'Beta is present OFF and ON. The wait lets the medication effect settle, so the window does not mix two states.',
        ],
        feedback: 'A window that straddles the transition mixes OFF and ON activity and underestimates the change.',
        hint: 'What would a window that includes the transition contain?',
        sources: [read.kuhn2006, read.brown],
        practical: true,
      },
      {
        id: 'real-levodopa',
        title: 'A real patient, OFF and ON',
        intro: 'The same comparison in real data: one minute of rest from each STN, before and after levodopa.',
        explain: [
          'This recording comes from an openly shared dataset of people with Parkinson’s disease whose DBS leads were externalised after surgery and recorded at rest OFF and then ON levodopa (Rassoulou et al., 2024; OpenNeuro ds004998, CC0). The contacts were recorded against the amplifier’s reference; the panel forms bipolar pairs, as in the simulator.',
          'Real data are less tidy than the simulator. In this patient a clear beta peak, and its fall ON levodopa, appear on some contact pairs and not others. One contact was marked bad during the ON recording, so pairs that use it cannot be compared.',
          'Many patients show no clear beta peak in a minute of rest. In the participants screened for this lesson, fewer than half did; this patient was chosen because both sides do. The panel’s note gives the numbers and the selection criterion.',
        ],
        steps: [
          'Open the real recording panel. With L 2–3 selected, compare the OFF and ON spectra and the beta power ratio.',
          'Try L 1–2 and L 1–3, then the right side. Where does a clear peak appear, and does beta fall ON on those pairs?',
          'Notice that pairs using left contact 0 are disabled. Hover over one to see why.',
          'Step through the excerpts: can you see beta in the raw trace, or only in the spectrum?',
        ],
        tools: ['recording'],
        predict: {
          question: 'On the pair with this patient’s clearest OFF beta peak, what will beta power be ON levodopa?',
          options: [
            'Higher',
            'Lower',
            'About the same',
          ],
          answer: 1,
          reveal: 'Lower: on L 2–3 beta power falls to about 0.6 times its OFF value, and similarly on R 0–1. Pairs without a clear OFF peak change little.',
        },
        task: 'Fewer than half of the patients screened for this lesson showed a clear beta peak in a minute of rest. What is the best conclusion?',
        options: [
          'Those patients cannot have Parkinson’s disease',
          'A missing peak in one short recording does not rule out pathological beta: it varies between patients, contacts and recording conditions',
          'Beta oscillations are only found in simulations',
        ],
        correct: 1,
        why: [
          'Every participant in this dataset has Parkinson’s disease. Beta is a frequent finding, not a universal one, and one short recording can miss it.',
          '',
          'This patient’s real recording shows a clear beta peak that falls ON levodopa on two pairs, as many studies report.',
        ],
        feedback:
          'Beta is a frequent but not universal marker. Studies look across many patients and contacts; one minute from a few contacts can miss it.',
        hint: 'Think about what one minute from four contacts per side can and cannot show.',
        sources: [read.rassoulou, read.kuhn2006],
      },
      {
        id: 'gamma-dyskinesia',
        title: 'A second biomarker: gamma',
        intro: 'Too much dopamine has its own signature: a narrow peak in the gamma range.',
        explain: [
          'When levodopa produces involuntary movements (peak-dose dyskinesia), chronic recordings from the STN and motor cortex have shown a narrow oscillation, usually between 60 and 90 Hz. Unlike beta, which tracks being under-treated, this gamma can indicate being over-treated.',
          'During stimulation this gamma often locks to exactly half the stimulation frequency, for example 65 Hz at 130 Hz. A good sensing setup therefore has to tell an entrained brain rhythm from an artifact. A controller using both biomarkers could avoid stimulating too little or too much.',
        ],
        steps: [
          'Switch levodopa ON and turn Dyskinesia on in the patient bar. Wait about 10 seconds.',
          'Select L 0–2 and set the spectrum range to 1–125 Hz. Find the narrow gamma peak.',
          'Turn stimulation on at contact 1, 130 Hz. Where does the gamma peak move?',
        ],
        tools: ['spectrum', 'stim'],
        predict: {
          question: 'When stimulation starts at 130 Hz, where will the narrow gamma peak go?',
          options: [
            'It will move to 130 Hz',
            'It will lock to 65 Hz, half the stimulation frequency',
            'It will stay at its own frequency',
          ],
          answer: 1,
          reveal: 'The gamma peak locks to 65 Hz. Under stimulation, this narrowband gamma can entrain to half the stimulation frequency.',
        },
        task: 'With dyskinesia and stimulation at 130 Hz, a narrow peak appears at exactly 65 Hz. What is the best interpretation?',
        options: [
          'Gamma entrained to half the stimulation frequency',
          'The aliased stimulation artifact',
          'A beta burst at a higher frequency',
        ],
        correct: 0,
        why: [
          '',
          'At 250 Hz sampling the 130 Hz artifact folds to 250 − 130 = 120 Hz, not to 65 Hz.',
          'Beta lies at 13–35 Hz. A narrow peak at exactly half the stimulation frequency points to entrainment.',
        ],
        feedback: 'Dyskinesia-related gamma tends to lock to half the stimulation frequency. The 130 Hz artifact aliases to 120 Hz at 250 Hz sampling, not to 65 Hz.',
        hint: 'Compute 130 ÷ 2, and separately where 130 Hz aliases at 250 Hz sampling.',
        sources: [pubmed('Gamma oscillations in the hyperkinetic state detected with chronic human brain recordings in Parkinson’s disease'), read.kuhn2006],
      },
      {
        id: 'daily-beta',
        title: 'Beta across the day',
        intro: 'Sensing implants log beta power every few minutes for weeks. Read a day of it.',
        explain: [
          'Chronic sensing records average power in a narrow band around the patient’s beta peak at regular intervals, often every 10 minutes. Plotted over a day, it shows how symptoms and treatment interact outside the clinic.',
          'Beta dips after each levodopa dose and rises again as the dose wears off. It is also lower during sleep. Moving or adding doses changes how long beta stays high (under-treated) and can introduce periods of peak-dose gamma (over-treated). Real logs are noisier and also reflect activity, posture and artifacts.',
        ],
        steps: [
          'Open the chronic timeline. Find the rise in beta before each dose: that is wearing off.',
          'Remove the 15:00 dose and compare the hours of high beta.',
          'Add doses until high-beta time is short, and watch for dyskinesia-related gamma at peak dose.',
        ],
        tools: ['chronic'],
        predict: {
          question: 'If you remove the 15:00 dose, what will happen to the hours of high beta?',
          options: [
            'They will increase in the afternoon',
            'They will fall',
            'Nothing will change',
          ],
          answer: 0,
          reveal: 'Without the 15:00 dose, the earlier dose wears off and beta stays high through the afternoon, so under-treated hours increase.',
        },
        task: 'On a 10-minute beta log, beta climbs steadily during the hour before each scheduled dose and falls within an hour of taking it. What does this pattern most likely show?',
        options: ['Wearing off between doses', 'Sleep', 'Stimulation artifact'],
        correct: 0,
        why: [
          '',
          'Sleep lowers beta for hours overnight. It does not rise and fall with each daytime dose.',
          'A stimulation artifact would not climb before each dose and fall after it. Timing tied to doses points to medication.',
        ],
        feedback: 'Beta rising as the previous dose fades, and falling once the next takes effect, is the signature of wearing off.',
        hint: 'Relate the timing of the rise and fall to the dose times.',
        sources: [read.percept, read.neumann, read.kuhn2006],
      },
    ],
  },
  {
    id: 'bursts',
    title: 'Bursts and movement',
    summary: 'See beta as a series of bursts and watch it fall during movement.',
    lessons: [
      {
        id: 'beta-bursts',
        title: 'Beta comes in bursts',
        intro: 'Beta is not a steady tone. It waxes and wanes in bursts of different lengths.',
        explain: [
          'Band-pass the signal around the beta peak and compute its amplitude envelope. A common definition marks a burst when the envelope exceeds its 75th percentile for at least 100 ms. OFF medication, long bursts are more frequent, and longer bursts have been linked to worse motor symptoms.',
          'The threshold matters. If you recompute the 75th percentile separately for the ON recording, about a quarter of every recording is labelled as bursting no matter what the medication did. To compare states, fix the threshold from a baseline, such as the OFF recording, and apply it to both.',
        ],
        steps: [
          'Capture OFF and ON windows as in the previous module (or reuse them).',
          'In the burst panel, choose Threshold: from this window. Compare mean burst durations OFF and ON.',
          'Switch to Threshold: fixed from OFF capture and compare again. Which comparison reflects the medication effect?',
        ],
        tools: ['bursts', 'spectrum'],
        predict: {
          question: 'With one fixed threshold, how will beta bursts ON levodopa compare with OFF?',
          options: [
            'Longer',
            'The same',
            'Shorter',
          ],
          answer: 2,
          reveal: 'ON levodopa, bursts measured against the OFF threshold are shorter. A fixed threshold is what lets the difference show.',
        },
        task: 'You set the threshold separately in each recording at its own 75th percentile. What is the problem?',
        options: [
          'Each recording is forced to spend a similar fraction of time above threshold, hiding real amplitude changes',
          'The 75th percentile cannot be computed for ON data',
          'Burst durations become negative',
        ],
        correct: 0,
        why: [
          '',
          'A percentile can be computed for any recording, ON or OFF. The issue is what it does to the comparison.',
          'Durations run from one threshold crossing to the next and are always positive. The issue is that each recording gets its own yardstick.',
        ],
        feedback:
          'A percentile threshold adapts to each recording. A fixed threshold from a baseline lets a weaker state show fewer and shorter bursts.',
        hint: 'What fraction of samples lies above a 75th percentile, by definition?',
        sources: [read.burstsMed, read.burstsAdbs],
      },
      {
        id: 'movement-erd',
        title: 'Movement and the beta rebound',
        intro: 'Ask the virtual patient to move a hand, and watch beta fall and then overshoot.',
        explain: [
          'Beta power in the STN falls during voluntary movement (event-related desynchronization), most strongly in the hemisphere opposite the moving hand. After movement stops it briefly rises above baseline, the post-movement beta rebound.',
          'Averaging power across many cued trials, aligned to the cue, reveals this time course even though each single trial is noisy. Average power, not raw voltage: the beta phase differs across trials and would cancel in a voltage average.',
        ],
        steps: [
          'In the movement panel, run 12 cued right-hand trials (you can accelerate collection).',
          'Compare the time courses for the left and right STN. Which side shows the deeper drop?',
          'Find the rebound after the stop cue at 2 s.',
        ],
        tools: ['movement'],
        predict: {
          question: 'During right-hand movement, what will left STN beta do?',
          options: [
            'Stay unchanged',
            'Fall during the movement, then briefly overshoot after it stops',
            'Rise during the movement',
          ],
          answer: 1,
          reveal: 'Left STN beta falls during right-hand movement and rebounds above its resting level for about a second after the stop cue.',
        },
        task: 'The right hand moves. Where should beta suppression be strongest?',
        options: ['Right STN', 'Left STN', 'Equal on both sides'],
        correct: 1,
        why: [
          'The right STN mainly serves the left side of the body. Beta drops there too, but less.',
          '',
          'Beta falls on both sides with movement, but more on the side opposite the moving hand.',
        ],
        feedback: 'Motor control is largely crossed, so the left STN, contralateral to the right hand, shows the larger drop.',
        hint: 'Each hemisphere mainly controls the opposite side of the body.',
        sources: [read.kuhn2004, read.burstsMed],
      },
    ],
  },
  {
    id: 'stim',
    title: 'Stimulation and artifacts',
    summary: 'Turn on stimulation, understand its artifact, and see why sandwich sensing works.',
    lessons: [
      {
        id: 'stim-artifact',
        title: 'The stimulation artifact',
        intro: 'Stimulation pulses are thousands of times larger than the LFP and arrive through the same lead.',
        explain: [
          'Stimulation commonly runs at around 130 Hz. At 250 samples per second the Nyquist frequency is 125 Hz, so a 130 Hz artifact cannot be represented and folds back to 250 − 130 = 120 Hz. Its harmonic at 260 Hz folds to 10 Hz.',
          'Close to the stimulating contact the artifact can exceed the amplifier’s input range. A saturated (clipped) channel loses the LFP entirely for as long as it stays at the limit. Clipping also creates new harmonics: the 4th harmonic of 130 Hz (520 Hz) folds to 520 − 2 × 250 = 20 Hz, a convincing but entirely artificial “beta peak”.',
        ],
        steps: [
          'Set Montage to Adjacent pairs. In the stimulation panel, turn stimulation on at left contact 1, 2 mA, 130 Hz.',
          'Select L 2–3 and find the artifact peak in the spectrum. Where does it appear?',
          'Select L 0–1, which includes the stimulating contact, and raise the amplitude to 4 mA. Look for CLIPPED on the trace and a sharp peak at 20 Hz in the spectrum. Then return to 2 mA.',
        ],
        tools: ['stim', 'spectrum'],
        predict: {
          question: 'Which pair will show the larger stimulation artifact with stimulation at contact 1?',
          options: [
            'L 0–1, which contains the stimulating contact',
            'L 2–3, which does not',
            'Both the same',
          ],
          answer: 0,
          reveal: 'The pair containing the stimulating contact shows a far larger artifact. The artifact falls off with distance, so contacts 2 and 3 see smaller, more similar amounts, and more of it cancels.',
        },
        task: 'Stimulation runs at 130 Hz and the LFP is sampled at 250 Hz. Where does the artifact appear in the spectrum?',
        options: ['130 Hz', '120 Hz', '65 Hz'],
        correct: 1,
        why: [
          '130 Hz is above the Nyquist frequency (125 Hz at 250 Hz sampling), so it cannot appear there. It folds back to 250 − 130 = 120 Hz.',
          '',
          '65 Hz is half the stimulation frequency, where entrained gamma can appear with dyskinesia. The artifact itself folds to 120 Hz.',
        ],
        feedback: '130 Hz lies above the 125 Hz Nyquist limit and folds back to 250 − 130 = 120 Hz.',
        hint: 'Reflect the frequency around the Nyquist limit, half the sampling rate.',
        sources: [read.percept, read.neumann],
      },
      {
        id: 'sandwich',
        title: 'Sandwich sensing',
        intro: 'Record from the two contacts on either side of the stimulating contact.',
        explain: [
          'When contact 1 stimulates, contacts 0 and 2 are the same distance from it, so they see nearly the same artifact. In the pair 0–2 the artifact largely cancels, just as the heartbeat did. This symmetric arrangement is often called sandwich sensing.',
          'Tissue is never perfectly symmetric, so a small residual remains. It sits near 120 Hz, well away from the beta band, so beta can still be measured during stimulation.',
        ],
        steps: [
          'With stimulation at left contact 1, compare the artifact peak in L 2–3 with L 0–2.',
          'Move stimulation to contact 2 and find the pair that now flanks it.',
          'Return stimulation to contact 1.',
        ],
        tools: ['stim', 'spectrum', 'lead'],
        task: 'Stimulation is on contact 2. Which pair gives sandwich sensing?',
        options: ['0–1', '1–3', '2–3'],
        correct: 1,
        why: [
          'Contacts 0 and 1 sit at different distances from contact 2, so they pick up different amounts of artifact and it does not cancel.',
          '',
          'The pair 2–3 contains the stimulating contact itself, so the full artifact enters the recording.',
        ],
        feedback: 'Contacts 1 and 3 sit 2 mm either side of contact 2, so the artifact is nearly equal on both and cancels.',
        hint: 'Pick the two contacts equally spaced on either side of the stimulating contact.',
        sources: [read.percept, read.neumann],
      },
      {
        id: 'stim-beta',
        title: 'Stimulation suppresses beta',
        intro: 'Effective stimulation near the beta generator reduces beta, the signal adaptive DBS uses.',
        explain: [
          'Stimulation near the motor STN suppresses beta power and shortens beta bursts. The effect depends on amplitude and on how close the stimulating contact is to the generator.',
          'Adaptive (closed-loop) DBS uses this relationship: it measures beta through a sandwich pair and raises or lowers stimulation according to beta power. The Adaptive DBS module builds such a controller on the sensing principles covered here.',
        ],
        steps: [
          'Select L 0–2 with stimulation off and note its beta power.',
          'Turn stimulation on at contact 1 and increase the amplitude in steps. Wait a few seconds at each step.',
          'Try stimulating contact 3 at the same amplitude and compare the suppression.',
        ],
        tools: ['stim', 'spectrum', 'lead'],
        predict: {
          question: 'As you raise the amplitude at contact 1, what will happen to beta in L 0–2?',
          options: [
            'It will rise',
            'It will not change',
            'It will fall progressively',
          ],
          answer: 2,
          reveal: 'Beta falls as the amplitude rises, and recovers over about a second when stimulation is reduced.',
        },
        task: 'Adaptive DBS adjusts stimulation according to beta power measured during stimulation. Which recording makes that possible?',
        options: [
          'A monopolar contact next to the stimulating contact',
          'A sandwich pair flanking the stimulating contact',
          'The pair containing the stimulating contact',
        ],
        correct: 1,
        why: [
          'A monopolar contact is compared with the case in the chest, so nothing cancels the large stimulation artifact.',
          '',
          'A pair containing the stimulating contact records the full artifact, which can saturate the amplifier.',
        ],
        feedback: 'The flanking pair cancels most of the artifact, so beta remains measurable while stimulation runs.',
        hint: 'Which recording kept the artifact smallest in the previous lesson?',
        sources: [read.little, read.burstsAdbs, read.neumann],
      },
    ],
  },
  {
    id: 'programming',
    title: 'Program the stimulator',
    summary: 'Test each contact for benefit and side effects, and choose the widest therapeutic window.',
    lessons: [
      {
        id: 'monopolar-review',
        title: 'Run a monopolar review',
        intro: 'Test one contact at a time, raising the amplitude until benefit appears and then until a side effect does.',
        explain: [
          'After implantation, clinicians test each contact in turn with the implant case as the return electrode (monopolar). For each contact they raise the amplitude in small steps, note the lowest amplitude giving clear benefit (for example, reduced rigidity) and the lowest amplitude producing a side effect.',
          'The difference between the two is the therapeutic window. A wide window lets the patient be treated comfortably and leaves room for adjustment. Here, sensing data from earlier modules gives a head start: the contacts nearest the beta region often give benefit at low amplitudes.',
        ],
        steps: [
          'Open the Monopolar review panel. Select contact 0 and step the amplitude up in 0.1 mA increments until rigidity relief reaches at least 50%. Record the benefit threshold.',
          'Keep stepping up until a side effect appears, and record it. Watch the brain model in Target view: the field and any reached pathway light up.',
          'Repeat for the other contacts and compare their windows in the table.',
        ],
        tools: ['review'],
        task: 'Contact 2 gives benefit at 2.0 mA and muscle contraction at 2.4 mA. Contact 1 gives benefit at 1.6 mA and muscle contraction at 4.1 mA. Which is the better choice?',
        options: ['Contact 2, because its side effect needs more than 2 mA', 'Contact 1, because its window is 2.5 mA rather than 0.4 mA', 'Either, because both give benefit'],
        correct: 1,
        why: [
          'Its side effect starts only 0.4 mA above its benefit threshold. What matters is the gap between the two, the therapeutic window.',
          '',
          'Both help, but contact 2 leaves only 0.4 mA before side effects. A small change in amplitude or swelling around the lead could cross it.',
        ],
        feedback: 'Contact 1 leaves 2.5 mA between benefit and side effect; contact 2 only 0.4 mA. The wider window is safer and easier to adjust.',
        hint: 'Subtract each benefit threshold from its side-effect threshold.',
        sources: [read.volkmann, read.vta],
      },
      {
        id: 'field-shaping',
        title: 'Where side effects come from',
        intro: 'Side effects tell you which neighbouring pathway the field has reached.',
        explain: [
          'The internal capsule, carrying motor fibres to the face and limbs, runs alongside the STN laterally and anteriorly. Spread into it causes muscle contraction or slurred speech. Medially and ventrally, spread towards oculomotor fibres can cause eye deviation or double vision. The type of side effect therefore hints at the direction of spread.',
          'Pulse width changes how much charge each pulse delivers. Shorter pulses need more current for the same effect but can affect different elements unequally. Clinical studies have reported wider therapeutic windows with short pulses (around 30 µs). In this model, short pulses spare the capsule more than the motor STN.',
        ],
        steps: [
          'In Target view, stimulate the top contact and raise the amplitude until the internal capsule lights up.',
          'Try the deepest contact and see which pathway it reaches first.',
          'Switch to 30 µs and repeat one contact: compare both thresholds with 60 µs.',
        ],
        tools: ['review'],
        task: 'Muscle contraction in the face appears at a low amplitude on an upper contact. Which structure has the field most likely reached?',
        options: ['The internal capsule', 'The red nucleus', 'The contralateral STN'],
        correct: 0,
        why: [
          '',
          'Muscle contraction comes from activating motor fibres. They run in the internal capsule, lateral to the STN; the red nucleus lies medial and is not a motor fibre tract.',
          'The other STN is in the opposite hemisphere, centimetres away. A field a few millimetres across cannot reach it.',
        ],
        feedback: 'Motor fibres in the internal capsule run lateral to the STN; their activation causes muscle contraction.',
        hint: 'Which nearby pathway carries motor commands to the face and limbs?',
        sources: [read.shortPulse, read.volkmann, read.vta],
      },
    ],
  },
  {
    id: 'adaptive',
    title: 'Adaptive DBS',
    summary: 'Close the loop: let sensed beta decide when to stimulate, and tune the controller.',
    lessons: [
      {
        id: 'close-the-loop',
        title: 'Close the loop',
        intro: 'Instead of stimulating all the time, let the patient’s own beta decide when stimulation is needed.',
        explain: [
          'Adaptive (closed-loop) DBS measures a biomarker and adjusts stimulation in response. Here the biomarker is beta amplitude, sensed through the sandwich pair around the stimulating contact. A single-threshold controller ramps the amplitude up while sensed beta is above a threshold and down while it is below.',
          'The aim is similar benefit with less stimulation: fewer side effects and less battery use. Early short studies reported benefit with substantially less stimulation than continuous DBS.',
          'Adaptive DBS is now in clinical use. In February 2025 the US FDA approved a sensing-based adaptive system for Parkinson’s disease on the strength of the ADAPT-PD trial. In that trial, people already doing well on continuous DBS used adaptive DBS at home for months; most met its goal of keeping well-controlled time without troublesome dyskinesia, and safety was acceptable. The approved system adjusts amplitude between clinician-set limits from a beta-range signal, in single- or dual-threshold modes; this lab simulates the single-threshold one. Energy savings in that trial were modest (about 15% with a single threshold), and which biomarker and controller work best for whom is still being researched.',
        ],
        steps: [
          'Keep medication OFF and the patient at rest. Select L 0–2 and choose Capture OFF in the spectrum panel.',
          'In the Adaptive DBS panel, switch adaptive stimulation on with left contact 1. Watch the delivered amplitude follow the sensed beta estimate.',
          'Compare the mean amplitude and the beta power with continuous stimulation at the maximum amplitude.',
        ],
        tools: ['adaptive', 'spectrum'],
        predict: {
          question: 'Compared with continuous stimulation at the maximum amplitude, how much energy will adaptive DBS deliver?',
          options: [
            'The same',
            'Less',
            'More',
          ],
          answer: 1,
          reveal: 'Adaptive DBS delivers less: it stimulates hard only while beta is high and turns down between bursts.',
        },
        task: 'The threshold is set below the lowest value the beta estimate ever reaches. How will the adaptive system behave?',
        options: [
          'It will never stimulate',
          'It will stimulate continuously at its maximum amplitude, like conventional DBS',
          'It will stimulate only during movement',
        ],
        correct: 1,
        why: [
          'Stimulation rises whenever the estimate is above the threshold. If it is always above, the controller never turns down.',
          '',
          'The controller follows beta, not movement. With a threshold this low, beta is above it at rest and during movement alike.',
        ],
        feedback: 'If sensed beta is always above threshold, the controller ramps up and stays at its maximum, which is continuous DBS with extra steps.',
        hint: 'Compare the estimate with the threshold at every moment. Which way does the amplitude ramp?',
        sources: [read.adaptPd, read.little, read.burstsAdbs, read.neumann],
      },
      {
        id: 'tune-adaptive',
        title: 'Tune the controller',
        intro: 'A controller is only as good as its sensing band, threshold, smoothing and ramp.',
        explain: [
          'The sensing band should sit on the patient’s own beta peak. A band placed off the peak senses mostly background, so the controller rarely triggers. The threshold sets how much beta is tolerated before stimulation rises.',
          'Smoothing trades noise for speed: a short time constant follows individual bursts, a long one follows slower changes such as medication cycles. The ramp speed limits how quickly amplitude can change, which matters for comfort as well as responsiveness.',
        ],
        steps: [
          'Find the left beta peak in the spectrum with stimulation off, then set the sensing centre to it.',
          'Set the threshold near the middle of the estimate’s usual range, a fast ramp (6–12 mA/s) and short smoothing (0.1–0.25 s), with a maximum of 3 mA.',
          'Let it run for 20 seconds without changing settings, then compare beta and mean amplitude with your OFF capture.',
        ],
        tools: ['adaptive', 'spectrum'],
        task: 'The sensing band is centred at 30 Hz but the patient’s beta peak is at 19 Hz. What is the likely result?',
        options: [
          'The controller rarely stimulates because the band senses mostly background activity',
          'The controller stimulates harder because 30 Hz is a higher frequency',
          'The stimulation frequency changes to 30 Hz',
        ],
        correct: 0,
        why: [
          '',
          'A higher sensing frequency does not mean more stimulation. The controller responds to power in its band, and this band misses the beta peak.',
          'The sensing band and the stimulation frequency are separate settings. Changing what is sensed does not change what is delivered.',
        ],
        feedback: 'An off-peak band carries little of the patient’s beta, so the estimate stays low and rarely crosses the threshold.',
        hint: 'What does the band-pass filter pass through to the estimate when the beta peak lies outside it?',
        sources: [read.little, read.arlotti, read.neumann],
      },
    ],
  },
  {
    id: 'beyond',
    title: 'Beyond Parkinson’s',
    summary: 'Other disorders, other targets, other biomarkers: pallidal theta in dystonia, thalamic tremor activity, and focused ultrasound as a lesion instead of a lead.',
    lessons: [
      {
        id: 'dystonia-gpi',
        title: 'Dystonia and the pallidum',
        intro: 'In dystonia the lead goes to the internal globus pallidus, and the rhythm to look for is slower.',
        disorder: 'dystonia',
        explain: [
          'Deep brain stimulation for dystonia usually targets the posteroventral internal globus pallidus (GPi). Recordings there in dystonia often show increased low-frequency activity, in the theta and low alpha range (about 4–12 Hz), rather than the parkinsonian beta peak.',
          'Levodopa does not have the effect it has in Parkinson’s disease, and clinical improvement after GPi stimulation can take weeks to months, so a fast biomarker is especially valuable. The patient here has a pallidal low-frequency peak that stimulation reduces.',
        ],
        steps: [
          'This lesson switches the virtual patient to dystonia: the leads now sit in the GPi. Look at Target view.',
          'Select L 0–2 and find the 3–12 Hz peak in the spectrum. Compare it with the beta band, where there is little.',
          'Turn stimulation on at contact 1 and compare the low-frequency peak.',
        ],
        tools: ['spectrum', 'stim'],
        task: 'A GPi recording in a patient with dystonia shows a clear 7 Hz peak and little beta. How should you read it?',
        options: [
          'As the low-frequency pallidal activity often reported in dystonia',
          'As an artifact, because only beta is meaningful in DBS recordings',
          'As proof that the patient has Parkinson’s disease',
        ],
        correct: 0,
        why: [
          '',
          'Low-frequency pallidal activity is a widely reported finding in dystonia and is studied as a possible marker, so it should not be dismissed.',
          'This is a GPi recording in a patient with dystonia. A 7 Hz peak with little beta is not the Parkinsonian pattern.',
        ],
        feedback: 'Biomarkers depend on the disorder and the target. In dystonia, pallidal theta–alpha activity is the commonly reported candidate.',
        hint: 'Is beta the only oscillation that matters, whatever the disorder?',
        sources: [read.dystonia, read.dystoniaTheta],
      },
      {
        id: 'tremor-vim',
        title: 'Tremor and the thalamus',
        intro: 'For essential tremor the lead targets the thalamus, and the brain rhythm follows the shaking hand.',
        disorder: 'tremor',
        explain: [
          'Essential tremor is commonly treated by stimulating the ventral intermediate nucleus (VIM) of the thalamus. Essential tremor is mostly an action and postural tremor, so it appears when the arms are held out or used, typically at 4–12 Hz.',
          'Thalamic recordings often contain activity at the tremor frequency, mainly opposite the tremoring hand, and it can be compared with an accelerometer on the hand. Effective stimulation reduces both. Because the tremor comes and goes with posture, tremor-triggered stimulation is an obvious candidate for adaptive DBS.',
        ],
        steps: [
          'This lesson switches the virtual patient to essential tremor: the leads sit in the VIM. Look at Target view.',
          'Choose Hold right arm in the patient bar. Watch the accelerometer and the L 0–2 spectrum.',
          'Compare the left and right VIM, then turn stimulation on and watch the tremor amplitude.',
        ],
        tools: ['tremor', 'spectrum', 'stim'],
        practical: true,
        predict: {
          question: 'When stimulation turns on in the left VIM, what will happen to the right-hand tremor?',
          options: [
            'It will shrink',
            'It will grow',
            'It will not change',
          ],
          answer: 0,
          reveal: 'The tremor shrinks within seconds of stimulation starting, one reason the VIM is a target for tremor.',
        },
        task: 'The right arm is held out and an accelerometer shows 5.5 Hz tremor. Where is a matching 5.5 Hz LFP peak most expected?',
        options: ['Left VIM', 'Right VIM', 'Neither: tremor is purely peripheral'],
        correct: 0,
        why: [
          '',
          'Each thalamus mainly serves the opposite side of the body, so right-arm tremor is expected in the left VIM.',
          'Activity at the tremor frequency has been recorded in the thalamus of people with tremor, so it is not purely peripheral.',
        ],
        feedback: 'Each thalamus mainly controls the opposite side of the body, so the left VIM carries the strongest right-hand tremor activity.',
        hint: 'Which hemisphere controls the right hand?',
        sources: [read.tremor, read.neumann],
      },
      {
        id: 'focused-ultrasound',
        title: 'Focused ultrasound: a lesion instead of a lead',
        intro: 'The same VIM target, treated without an implant: heat a small spot from outside the skull until it is permanently lesioned.',
        disorder: 'tremor',
        explain: [
          'MR-guided focused ultrasound (MRgFUS) aims many ultrasound beams through the intact skull so that they meet at one point in the VIM, heating it until a small permanent lesion forms (a thalamotomy). There is no incision and no implant. It was approved in the US for essential tremor in 2016 after a randomized sham-controlled trial, and it treats one side at a time; treating the second side is a separate, later decision where it is approved.',
          'MR thermometry shows where the heat lands, which can be slightly off the aim. Low-energy sonications check the alignment; stronger but still sub-lethal test sonications cause reversible effects, so the team can examine the awake patient for tremor relief and side effects before committing to a permanent lesion.',
          'The trade-offs mirror DBS. There is no hardware, battery or infection risk from an implant, but a lesion cannot be adjusted or switched off. Swelling around it makes side effects common early, and many fade; in the pivotal trial, gait disturbance and numbness or tingling were common and persisted at 12 months in some patients. There is also no electrode, so nothing can be recorded or sensed afterwards.',
        ],
        steps: [
          'The patient has right-hand tremor, so you are treating the left VIM. Start with an alignment sonication and compare where the heat lands with your aim.',
          'Correct the aim for that offset, then run test sonications. Tingling points to the sensory nucleus (Vc) behind the VIM; weakness or slurred speech points to the internal capsule beside it.',
          'When a test gives good tremor relief without side effects, make the lesion. Compare the day after with three months.',
        ],
        tools: ['ultrasound'],
        predict: {
          question: 'Compared with the day after the lesion, how will the side effects look at three months?',
          options: ['Smaller', 'Larger', 'The same'],
          answer: 0,
          reveal: 'Much of the early effect comes from swelling around the lesion, which settles over weeks. The lesion itself, and its tremor benefit, remain.',
        },
        task: 'Why do teams deliver sub-ablative test sonications before the lesioning one?',
        options: [
          'To check, reversibly, that the spot relieves tremor without side effects before making a permanent lesion',
          'To warm the skull so that later sonications need less energy',
          'To record thalamic activity at the target, as a DBS lead would',
        ],
        correct: 0,
        why: [
          '',
          'Skull heating is a limit on the procedure, not a goal. Tests are for checking the clinical effect at the spot.',
          'Focused ultrasound has no electrode, so nothing is recorded. Feedback comes from examining the awake patient and from MR thermometry.',
        ],
        feedback: 'A lesion cannot be undone, so the team first checks the spot with reversible heating: tremor relief without tingling, weakness or speech problems.',
        hint: 'Which step of the procedure can still be taken back?',
        sources: [read.fus, read.tremor],
      },
    ],
  },
  {
    id: 'epilepsy',
    title: 'Epilepsy: scheduled and responsive stimulation',
    summary: 'A different kind of signal: find focal seizures in thalamic recordings, tune a detector, and compare stimulation on a schedule with stimulation on demand.',
    lessons: [
      {
        id: 'epilepsy-leads',
        title: 'Leads for epilepsy',
        intro: 'For focal seizures that medicines do not control, leads go to a hub of the seizure network or to the seizure focus itself.',
        disorder: 'epilepsy',
        explain: [
          'About a third of people with epilepsy keep having seizures despite medication. When surgery to remove the seizure focus is not possible, neurostimulation is an option. Two approaches are approved in the US: deep brain stimulation of the anterior nucleus of the thalamus (ANT), approved in 2018, and responsive neurostimulation (RNS), approved in 2013.',
          'ANT DBS places a lead in each anterior thalamus, a hub of the limbic circuit that focal seizures often reach. In the pivotal SANTE trial it stimulated on a schedule, whatever the brain was doing: one minute on, five minutes off, at 145 Hz. Responsive neurostimulation places leads at one or two seizure foci and stimulates only when it detects seizure-like activity.',
          'In this lab both leads sit in the ANT, so you can record seizures reaching the thalamus on each side. The simulated patient’s seizures start on one side and spread to the other within a few seconds.',
        ],
        steps: [
          'This lesson switches the virtual patient to focal epilepsy: the leads sit in the anterior nucleus of the thalamus. Choose Target view in the brain model.',
          'Wait for a seizure: the region glows as seizure activity reaches it, first on one side, then on the other.',
          'Reveal the seizure region to see where the lead crosses it.',
        ],
        tools: ['lead'],
        task: 'What most distinguishes responsive neurostimulation from ANT DBS as delivered in the SANTE trial?',
        options: [
          'It stimulates when it detects seizure-like activity, through leads at the seizure focus',
          'It is the only one of the two that needs brain surgery',
          'It stimulates continuously at a higher frequency',
        ],
        correct: 0,
        why: [
          '',
          'Both need brain surgery: ANT DBS leads go into the thalamus, and RNS leads go into or onto the brain at the focus.',
          'It is the opposite: RNS stimulates in short bursts only after detections, while SANTE stimulated on a fixed schedule.',
        ],
        feedback: 'ANT DBS in SANTE ran on a schedule (one minute on, five off) from a network hub; responsive neurostimulation detects activity at the focus and responds with short bursts.',
        hint: 'One runs on a timer; what does the other wait for?',
        sources: [read.sante, read.rns],
      },
      {
        id: 'seizure-signals',
        title: 'What a seizure looks like',
        intro: 'A focal seizure is not a single rhythm: it starts fast and small, then grows and slows until it stops abruptly.',
        disorder: 'epilepsy',
        explain: [
          'In intracranial recordings, many focal seizures begin with low-voltage fast activity: a small, fast rhythm (beta to gamma) while the background flattens. It evolves into rhythmic activity that grows in amplitude and slows in frequency, often into spike-and-wave complexes, and then stops abruptly, often followed by a few seconds of suppressed, flat activity.',
          'Between seizures, brief interictal spikes appear. They show that the tissue is irritable but are not seizures. Artifacts such as chewing can also produce bursts of large activity. A detector has to tell all of these apart.',
          'Here a seizure lasts 14–24 seconds and they come every minute or so, so you can see several in a lesson; in real life seizures are usually days or weeks apart. Seizure patterns also differ between people and recording sites.',
          'Seizures spread along connections. The ANT lies on the Papez circuit: the hippocampus projects through the fornix and the mammillary bodies to the ANT, which projects on to the cingulate cortex. A seizure that starts in the hippocampus can therefore be recorded in the ANT, and it can cross to the other hemisphere. The 3D brain draws this schematically, with a hippocampal focus.',
        ],
        steps: [
          'For this patient the recording switches to ±50 µV and a 10 s window. Watch the traces and the spectrogram under them.',
          'When a seizure comes, compare the left and right leads: which starts first? In the 3D brain, watch it travel from the hippocampus up the fornix to the ANT, then across to the other side.',
          'In the Seizure overview, watch the dominant frequency during a seizure, then show the true seizures to check your reading.',
        ],
        tools: ['seizures', 'spectrum'],
        predict: {
          question: 'As the simulated seizure evolves, its dominant frequency will…',
          options: ['Rise', 'Fall (slow down)', 'Stay the same'],
          answer: 1,
          reveal: 'It slows: after the fast onset, the rhythm starts near 6–8 Hz and slows towards 3 Hz while it grows, a common pattern of evolution in focal seizures.',
        },
        task: 'Seizure activity appears in the right ANT recording about three seconds before the left. What is the most likely explanation?',
        options: [
          'The seizure starts on the right side and spreads to the left',
          'The seizure starts on the left side, and the right lead records it early',
          'The right lead picks up more of the heartbeat',
        ],
        correct: 0,
        why: [
          '',
          'A recording cannot show a seizure before it reaches the recorded tissue. Activity appearing first on the right points to a start on the right.',
          'The heartbeat is a regular artifact at about once a second, not an evolving rhythm, and the bipolar pairs largely cancel it.',
        ],
        feedback: 'Activity appears first nearest where the seizure starts, then spreads. Here the right side leads, so the seizures most likely start on the right.',
        hint: 'Can activity reach a recording before it has spread there?',
        sources: [read.rns, read.sante],
      },
      {
        id: 'seizure-detector',
        title: 'Tune a seizure detector',
        intro: 'Catch every seizure early without firing on chewing and spikes: the balance a responsive device has to strike.',
        disorder: 'epilepsy',
        practical: true,
        explain: [
          'Responsive devices detect seizures with simple features that can be computed continuously on a small implant. Line length (how much the signal moves per second) rises with both amplitude and frequency. Band amplitude follows activity in one frequency range. Area and spectral power are other common choices.',
          'Each detector trades sensitivity against false alarms and speed. A low threshold catches seizures early but also fires on artifacts; persistence (how long the feature must stay above threshold) rejects brief events such as spikes and chewing, at the cost of a later detection. The channel matters too: a pair on the side where seizures start, and across the seizure region, sees them first and largest.',
          'Clinicians tune real devices by reviewing the recordings they store. Here the detector is scored against the simulator’s true seizure times, over the time since you last changed a setting.',
        ],
        steps: [
          'Find the side where seizures start (previous lesson) and choose a detector channel on that side.',
          'Start with line length and watch for false alarms during chewing. Try a longer persistence, then the 3–9 Hz amplitude feature, and adjust the threshold.',
          'When it looks right, leave the settings unchanged for 3 minutes with responsive stimulation off, then check the scores.',
        ],
        tools: ['detector'],
        task: 'Your detector catches every seizure but also fires during chewing, which lasts one to three seconds. Which single change most directly rejects the chewing while still catching seizures?',
        options: [
          'Increase the persistence so the feature must stay high for longer',
          'Lower the threshold',
          'Move the detector to the other lead',
        ],
        correct: 0,
        why: [
          '',
          'A lower threshold makes the detector fire more easily, so it adds false alarms rather than removing them.',
          'Chewing reaches both leads, and the other lead sees the seizures later and smaller, so this mainly costs sensitivity and speed.',
        ],
        feedback: 'Seizures last much longer than chewing bursts, so requiring the feature to stay high for longer rejects the artifact at the cost of a slightly later detection.',
        hint: 'What differs most between a seizure and a chewing burst?',
        sources: [read.rns, read.rnsNine],
      },
      {
        id: 'responsive-stim',
        title: 'Respond, or stimulate on a schedule',
        intro: 'Let detections trigger stimulation, then look at what the trials found over years.',
        disorder: 'epilepsy',
        explain: [
          'With responsive stimulation on, each detection triggers a short burst on the detecting lead. In the RNS pivotal trial, seizures fell by 37.9% with stimulation against 17.3% with sham over the 12-week blinded period. In SANTE, scheduled ANT stimulation reduced seizures by a median of 40.4% against 14.5% without stimulation in the 3-month blinded phase.',
          'Benefit grew with time in open-label follow-up: a median reduction of 69% at five years with ANT stimulation, and 75% at nine years with responsive stimulation. These later figures come without a control group, from the patients who stayed in the studies, so they should be read with care. Response varies widely, and some people barely improve.',
          'Side effects differ. In SANTE’s blinded phase, depression and memory problems were reported more often with stimulation. In long-term RNS follow-up there were no serious adverse events related to stimulation; both need brain surgery, with its risks of bleeding and infection. Responsive stimulation stimulates only briefly when it detects; its benefit in people seems to build gradually rather than come from stopping each seizure.',
        ],
        steps: [
          'Use the detector you tuned in the previous lesson. Switch responsive stimulation on and watch bursts follow detections.',
          'Show the true seizures and count how many end early. Compare the time spent stimulating with scheduled ANT stimulation.',
          'In the long-term outcome panel, compare the two therapies, then try New patient a few times to see the spread.',
        ],
        tools: ['responsive', 'longterm'],
        predict: {
          question: 'With responsive stimulation on, how many of this patient’s seizures will a burst stop early?',
          options: ['Nearly all', 'Some, depending on the patient', 'None'],
          answer: 1,
          reveal: 'Some end early and many do not, and the share differs between patients. In people, the benefit of responsive stimulation grows over months and years, beyond stopping individual seizures.',
        },
        task: 'Median seizure reduction with responsive stimulation rose from 44% at one year to 75% at nine years. What is the most important caution when reading this?',
        options: [
          'Follow-up after the blinded phase was open-label, without a control group, and only patients who stayed in the study were counted',
          'It means every patient had 75% fewer seizures after nine years',
          'It shows that each burst stops a seizure',
        ],
        correct: 0,
        why: [
          '',
          'A median is the middle patient: some improved far more, others barely at all.',
          'Long-term seizure counts cannot show what each burst did, and acute termination does not seem to explain most of the benefit.',
        ],
        feedback: 'Open-label follow-up has no control group, and people who leave a study (often those doing poorly) drop out of later medians, so long-term figures can flatter the typical outcome.',
        hint: 'Who is still counted after nine years, and what are they compared with?',
        sources: [read.rnsNine, read.santeLong, read.rns, read.sante],
      },
    ],
  },
]

export const lessons = modules.flatMap((m) => m.lessons)
export const moduleOf = (lessonId: string) => modules.find((m) => m.lessons.some((l) => l.id === lessonId))!
export const practicalLesson = (m: CourseModule) => m.lessons.find((l) => l.practical) ?? m.lessons.at(-1)!
