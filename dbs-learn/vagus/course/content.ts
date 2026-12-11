/**
 * Vagus Lab course: five modules, each ending in a practical graded against the simulation.
 * Every lesson opens the lab at a starting setting of its own; the learner can change anything.
 */
import type { Settings } from '../app/settings'
import type { PracticalId } from './practicals'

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
  /** Where the lab starts for this lesson. */
  lab: Partial<Settings>
  predict?: { question: string; options: string[]; answer: number; reveal: string }
  task: string
  options: string[]
  correct: number
  /** Why each wrong option is wrong, aligned with options; the correct one is ''. */
  why: string[]
  feedback: string
  hint: string
  sources: Reading[]
}
export interface CourseModule {
  id: PracticalId
  title: string
  summary: string
  /** The last lesson carries the module practical. */
  lessons: Lesson[]
}

const doi = (title: string, d: string): Reading => ({ title, url: 'https://doi.org/' + d })
const read = {
  upadhye: doi('Upadhye et al. 2022: fascicles of the human cervical vagus (micro-CT)', '10.1088/1741-2552/ac9643'),
  jayaprakash: doi('Jayaprakash et al. 2023: organ- and function-specific anatomical organisation of the vagus nerve', '10.1016/j.brs.2023.02.003'),
  chang: doi('Chang et al. 2020: quantitative estimation of nerve fiber engagement by vagus nerve stimulation', '10.1016/j.brs.2020.09.002'),
  woodbury: doi('Woodbury & Woodbury 1990: effects of vagal stimulation on experimentally induced seizures in rats', '10.1111/j.1528-1157.1990.tb05852.x'),
  krahl: doi('Krahl et al. 2001: destruction of peripheral C-fibers does not alter VNS-induced seizure suppression in rats', '10.1046/j.1528-1157.2001.09700.x'),
  benMenachem: doi('Ben-Menachem 2001: vagus nerve stimulation, side effects, and long-term safety', '10.1097/00004691-200109000-00005'),
  cochrane: doi('Panebianco et al. 2022: vagus nerve stimulation for focal seizures (Cochrane review)', '10.1002/14651858.CD002896.pub3'),
  grill: doi('Grill & Mortimer 1997: inversion of the current–distance relationship by transient depolarization', '10.1109/10.553708'),
  vuckovic: doi('Vuckovic et al. 2008: selective stimulation of the pig vagus: prepulses, slow rise and anodal block compared', '10.1088/1741-2560/5/3/002'),
  fangA: doi('Fang & Mortimer 1991: selective activation of small motor axons by quasi-trapezoidal current pulses', '10.1109/10.76383'),
  fangB: doi('Fang & Mortimer 1991: a method to effect physiological recruitment order in electrically activated muscle', '10.1109/10.76384'),
  sweeney: doi('Sweeney & Mortimer 1986: an asymmetric two-electrode cuff for generation of unidirectionally propagated action potentials', '10.1109/TBME.1986.325818'),
}

export const modules: CourseModule[] = [
  {
    id: 'fibers',
    title: 'A mixed nerve',
    summary: 'What a cuff on the neck surrounds: three kinds of fiber, two directions of travel, and how a recording tells them apart.',
    lessons: [
      {
        id: 'mixed-nerve',
        title: 'What the cuff surrounds',
        intro: 'The cervical vagus is not one wire. It is a bundle of fascicles carrying thousands of fibers of very different sizes, most of them sensory.',
        explain: [
          'About four in five fibers in the cervical vagus are thin unmyelinated C fibers, mostly sensory afferents carrying information from the chest and abdomen to the brainstem. The rest are myelinated: A fibers (including the motor fibers that leave in the recurrent laryngeal nerve to drive the vocal cords) and small B fibers (preganglionic parasympathetic fibers, including those that slow the heart).',
          'The fibers sit in a handful of fascicles, about six in the human mid-cervical vagus, each roughly half a millimetre across. In swine, motor and cardiac fibers gather in their own fascicles while small sensory fibers spread through most of them. The lab’s nerve follows that layout: one laryngeal fascicle, one cardiac fascicle, the rest mixed.',
          'Each dot in the nerve view stands for many real fibers. The colours are the fiber types: A, B and C.',
        ],
        steps: [
          'Open the nerve view and switch it to Cross-section.',
          'Find the laryngeal and cardiac fascicles, then look at how the C fibers (the most numerous dots) are spread.',
          'Press New subject a few times. The number and position of fascicles change from subject to subject, as they do between people.',
        ],
        lab: { seed: 1, amplitude: 800, width: 0.25 },
        task: 'Which fiber type is the most numerous in the cervical vagus?',
        options: ['A fibers', 'B fibers', 'C fibers', 'About equal numbers of each'],
        correct: 2,
        why: ['A fibers are the largest, not the most numerous: a small minority of the nerve.', 'B fibers are a small minority, mostly cardiac and other autonomic efferents.', '', 'The make-up is lopsided: roughly 80% of fibers are unmyelinated C fibers.'],
        feedback: 'Most of the vagus is unmyelinated C fibers, mainly sensory. The fibers that cause the common side effects (laryngeal A fibers) and the ones that slow the heart (B fibers) are a small minority.',
        hint: 'Count the dots of each colour in the cross-section, and remember each C dot stands for many fibers.',
        sources: [read.upadhye, read.jayaprakash],
      },
      {
        id: 'conduction',
        title: 'Fast and slow volleys',
        intro: 'A spike’s speed depends on the fiber. Recording a few centimetres away separates the types by when they arrive.',
        explain: [
          'Myelinated fibers conduct by jumping from node to node, at a speed roughly proportional to their diameter: in this model about 4 m/s per micrometre, so a 10 µm A fiber conducts at about 40 m/s and a 2.5 µm B fiber at about 10 m/s. Unmyelinated C fibers conduct continuously, at about 1 m/s, growing only with the square root of their diameter.',
          'The lab records 3 cm from the cuff. The A volley arrives within about 1–2 ms, the B volley at 2–4 ms, and the C volley tens of milliseconds later. That is why the recording has two traces: a fast one for A and B, a slow one for C.',
          'Each volley is the sum of many spikes. Fibers of different sizes arrive at slightly different times, so volleys spread out the further they travel, and the slow C volley is broad and small.',
        ],
        steps: [
          'The lab starts at 12 mA with 0.5 ms pulses: strong enough to fire every type.',
          'In the fast trace, find the A volley near 1 ms and the B volley after it.',
          'In the slow trace (64× averaging), find the C volley between about 35 and 60 ms.',
        ],
        lab: { seed: 1, amplitude: 12000, width: 0.5, sweeps: 64 },
        predict: {
          question: 'Which volley reaches the recording electrode last?',
          options: ['A', 'B', 'C', 'They arrive together'],
          answer: 2,
          reveal: 'The C volley arrives tens of milliseconds after the pulse, long after A (about 1 ms) and B (a few ms). Unmyelinated fibers conduct at about 1 m/s.',
        },
        task: 'An A volley peaks 0.75 ms after the pulse at an electrode 3 cm from the cuff. Roughly how fast are those fibers conducting?',
        options: ['About 4 m/s', 'About 40 m/s', 'About 400 m/s', 'About 1 m/s'],
        correct: 1,
        why: ['That would take 7.5 ms to travel 3 cm: B or slow A speed.', '', 'That would arrive in 0.075 ms, faster than any nerve fiber.', 'That is C-fiber speed: it would take 30 ms.'],
        feedback: '3 cm in 0.75 ms is 40 m/s: a large myelinated fiber of about 10 µm.',
        hint: 'Speed is distance divided by time: 30 mm ÷ 0.75 ms, and mm/ms is the same as m/s.',
        sources: [read.chang],
      },
      {
        id: 'direction',
        title: 'Both ways at once',
        intro: 'A spike started under the cuff runs in both directions. Which direction matters depends on the fiber.',
        explain: [
          'Under the cathode, current depolarises the fibers until they fire. The spike then travels both ways: toward the organs and toward the brain. For motor A fibers and cardiac B fibers, the spikes that matter are the ones that reach the organs: the larynx and the heart. For sensory C fibers, it is the spikes that reach the brainstem.',
          'Each organ readout reports one of those. In animal studies (Chang 2020), laryngeal EMG tracks A fibers, a drop in heart rate tracks B fibers, and a lengthening of the interval between breaths tracks C fibers. The lab follows that mapping.',
          'Which fibers produce VNS’s therapeutic effect is not settled. In rats, Woodbury and Woodbury (1990) linked anticonvulsant effect to C-fiber activation, but Krahl and colleagues (2001) found seizure suppression survived destruction of C fibers. The common side effects are better understood: hoarseness, voice change and cough come from the laryngeal fibers, and are more likely at higher stimulation.',
        ],
        steps: [
          'Switch the Recruitment card between “Reaching organs” and “Reaching brain”. For a monopolar cuff the two curves match until very high currents: spikes leave both ways.',
          'Raise the current and watch which organ readout changes first, and which last.',
          'Then try the practical below. It hides the fiber counts and the nerve: you have only the recording.',
        ],
        lab: { seed: 1, amplitude: 800, width: 0.25 },
        task: 'Which readout reports spikes travelling toward the brain?',
        options: ['Laryngeal EMG', 'Heart rate', 'Breathing interval', 'The fast eCAP trace'],
        correct: 2,
        why: ['EMG comes from laryngeal motor A fibers carrying spikes to the larynx.', 'Heart-rate slowing comes from cardiac B fibers carrying spikes to the heart.', '', 'The eCAP records spikes passing the electrode; it does not say what reaches the brain.'],
        feedback: 'The breathing reflex is driven by sensory C fibers, so it reports spikes reaching the brainstem. The other two readouts report spikes heading to organs.',
        hint: 'Think about which fiber type each readout follows, and whether that fiber is motor or sensory.',
        sources: [read.chang, read.woodbury, read.krahl, read.benMenachem, read.cochrane],
      },
    ],
  },
  {
    id: 'recruitment',
    title: 'Who fires first',
    summary: 'Electrical stimulation recruits fibers in the reverse of their natural order: large ones first. Pulse width and distance shape the order.',
    lessons: [
      {
        id: 'inverse-recruitment',
        title: 'Large fibers first',
        intro: 'Raise the current slowly and the fibers join in order of size: A, then B, then C, last by a wide margin.',
        explain: [
          'A stimulating current sets up a voltage that changes along each fiber. What excites a myelinated fiber is the difference in voltage between neighbouring nodes. Large fibers have nodes further apart, so they see bigger differences and fire at lower currents.',
          'This is the reverse of the natural order in which the nervous system recruits its own motor units (small first), so it is often called inverse recruitment. For VNS it means the laryngeal A fibers, which cause hoarseness, fire long before the C fibers do.',
          'In the lab, C fibers need many times the current that A fibers need. The gap is real: in rats, the breathing response that tracks C fibers needed the highest intensities of the three readouts (Chang 2020).',
        ],
        steps: [
          'Watch the Recruitment card while you raise the current from 0.2 mA.',
          'Note the current at which each curve reaches half: A, then B, then C.',
          'Check the Active now line: it counts fibers that fire at the current setting.',
        ],
        lab: { seed: 1, amplitude: 200, width: 0.25 },
        task: 'In what order do the fiber types reach threshold as the current rises?',
        options: ['C, B, A', 'A, B, C', 'B, A, C', 'All at once'],
        correct: 1,
        why: ['That is the order of their size from small to large, the reverse of what electrical stimulation does.', '', 'B fibers are smaller than A fibers, so they need more current.', 'Thresholds differ by size and distance; the curves are clearly spread.'],
        feedback: 'Large myelinated fibers first, then smaller myelinated ones, then unmyelinated C fibers far behind.',
        hint: 'Larger fibers have nodes further apart.',
        sources: [read.chang, read.fangB],
      },
      {
        id: 'strength-duration',
        title: 'Longer pulses, lower thresholds',
        intro: 'A longer pulse fires a fiber with less current. How much less depends on the fiber.',
        explain: [
          'Each fiber needs a certain amount of charge delivered fast enough. Lengthening the pulse lowers the current needed, until the pulse is long enough that the membrane has charged as far as it will. The pulse width at which threshold is twice its long-pulse value is called the chronaxie.',
          'Myelinated fibers have short chronaxies, about 0.1 ms for large A fibers in this model and a little longer for B. Unmyelinated C fibers have chronaxies of a millisecond or more. So a short pulse spares C fibers, and a long pulse helps C fibers far more than A fibers.',
          'A longer pulse also carries more charge per phase at a given current. Charge per phase, not current alone, is what limits tissue safety, so the lab shows it next to the amplitude.',
        ],
        steps: [
          'At 0.1 ms, find the current at which the laryngeal EMG first reaches 50 µV (A fibers).',
          'Switch to 0.5 ms and find it again. It falls by a few tens of percent.',
          'Compare the C curve in the Recruitment card at 0.1 ms and at 0.5 ms: it moves much further.',
        ],
        lab: { seed: 1, amplitude: 300, width: 0.1 },
        predict: {
          question: 'Going from 0.1 ms to 0.5 ms pulses, whose threshold falls the most?',
          options: ['A fibers', 'B fibers', 'C fibers', 'All fall by the same fraction'],
          answer: 2,
          reveal: 'C fibers, with their long chronaxie, benefit most from the longer pulse. A fibers’ thresholds fall by only a few tens of percent.',
        },
        task: 'You want to engage C fibers while keeping the current as low as possible. Which pulse width helps most?',
        options: ['0.05 ms', '0.1 ms', '0.25 ms', '1 ms'],
        correct: 3,
        why: ['A very short pulse raises C thresholds the most of all.', 'Short pulses suit fibers with short chronaxies (A), not C.', 'Better than 0.1 ms, but C fibers still benefit from longer pulses.', ''],
        feedback: 'C fibers have the longest chronaxie, so the longest pulse lowers their threshold the most. In rats, effective VNS used 0.5–1 ms pulses (Woodbury 1990). The price is more charge per phase.',
        hint: 'Which fiber has the longest chronaxie?',
        sources: [read.woodbury, read.chang],
      },
      {
        id: 'distance',
        title: 'Distance from the contact',
        intro: 'Where a fiber lies matters as much as how large it is. The practical asks you to measure a strength–duration pair on an unknown subject.',
        explain: [
          'The voltage a contact sets up falls with distance. A fiber near the edge of the nerve, close to the contact, fires at a much lower current than an identical fiber near the centre. Size and position combine: the first fibers to fire are large ones, and among fibers of similar size, those nearest the cuff go first.',
          'Because fascicle layout varies between people, so do thresholds: two subjects with the same fiber make-up can differ severalfold in the current needed for the same effect.',
          'Far above threshold, a monopolar cuff can stop the very fibers closest to it. The strong depolarisation under the contact is flanked by regions of hyperpolarisation (virtual anodes) on either side, which can block a spike before it leaves. You will meet this again in module 5.',
        ],
        steps: [
          'In the cross-section, raise the current slowly and watch where the first A dots fill in. A large fiber deep in the nerve can still beat a smaller one near the edge.',
          'Press New subject and repeat. The first fibers to fire move with the fascicles.',
          'Then do the practical: the fibers are hidden, and you find two EMG thresholds from the readout alone.',
        ],
        lab: { seed: 1, amplitude: 500, width: 0.25 },
        task: 'Two identical A fibers: one 0.3 mm from the contact, one at the centre of the nerve. Which has the higher threshold?',
        options: ['The one near the contact', 'The one at the centre', 'They are the same: same size, same threshold', 'It depends only on pulse width'],
        correct: 1,
        why: ['Closer to the contact the field is stronger, so it fires earlier.', '', 'Size sets the threshold only for a given distance; distance matters as much.', 'Pulse width changes both thresholds, but the deeper fiber stays the harder one to fire.'],
        feedback: 'The field weakens with distance, so the fiber in the middle of the nerve needs more current.',
        hint: 'How does the voltage from a contact change as you move away from it?',
        sources: [read.jayaprakash, read.grill],
      },
    ],
  },
  {
    id: 'reading',
    title: 'Reading the response',
    summary: 'You cannot see fibers in a person. You see an averaged recording and the organs’ responses. This module is about reading them.',
    lessons: [
      {
        id: 'ecap',
        title: 'Averaging the eCAP',
        intro: 'The evoked compound action potential is microvolts on top of noise. Averaging many sweeps brings it out.',
        explain: [
          'Each pulse evokes the same volleys at the same delay, while noise is different every time. Averaging N sweeps keeps the volleys and shrinks random noise by the square root of N: 16 sweeps cut it fourfold, 64 sweeps eightfold.',
          'At the start of every sweep sits the stimulus artifact: the stimulating current itself, picked up directly by the recording electrode. It follows the shape of the pulse, so a slow-fall pulse leaves a longer artifact that can hide an early volley.',
          'The C volley is small and spread out, so it usually needs the most averaging to see.',
        ],
        steps: [
          'Set averaging to 1 sweep and look at the slow trace. The C volley is lost in the noise.',
          'Switch to 16, then 64 sweeps. The C volley emerges.',
          'Choose the Slow fall shape and look at how the artifact grows at the start of the fast trace.',
        ],
        lab: { seed: 1, amplitude: 12000, width: 0.5, sweeps: 1 },
        task: 'Going from 1 sweep to 16 sweeps, how much does the random noise in the average fall?',
        options: ['2 times', '4 times', '16 times', 'It does not change'],
        correct: 1,
        why: ['That would be 4 sweeps.', '', 'Noise falls with the square root of the number of sweeps, not in proportion.', 'Averaging keeps what repeats and cancels what does not.'],
        feedback: '√16 = 4. To halve the noise again you need four times as many sweeps: 64.',
        hint: 'Noise falls as the square root of the number of sweeps.',
        sources: [read.chang],
      },
      {
        id: 'markers',
        title: 'Organ readouts',
        intro: 'Three physiological signals report three fiber types: EMG for A, heart rate for B, breathing for C.',
        explain: [
          'During a train of pulses (30 Hz for 10 s in the lab), laryngeal muscles contract if enough laryngeal A fibers carry spikes to them: that shows as EMG. Heart rate falls if enough cardiac B fibers reach the heart. And breathing slows if enough sensory C fibers carry spikes to the brainstem.',
          'Chang and colleagues (2020) used exactly these readouts in rats to estimate A, B and C engagement. In the lab, a readout “counts” when it passes a threshold: 50 µV of EMG, a 2% drop in heart rate, a 5% rise in the breathing interval.',
          'Each subject has its own gains, so the size of a response at full recruitment varies. The threshold current is the more robust number to compare.',
        ],
        steps: [
          'Raise the current from 0.1 mA and note the order in which the three readouts cross their thresholds.',
          'Compare with the Recruitment card: each readout follows its fiber type.',
          'Switch the wiring to bipolar and see whether the order changes.',
        ],
        lab: { seed: 1, amplitude: 100, width: 0.5 },
        task: 'During a train, the heart rate falls by 6% while the EMG stays flat. Which fibers is the setting engaging?',
        options: ['Laryngeal A fibers', 'Cardiac B fibers', 'Sensory C fibers only', 'None: heart rate varies on its own'],
        correct: 1,
        why: ['Laryngeal A fibers would show as EMG.', '', 'C fibers report through the breathing readout.', 'In the lab the readouts move only with fiber activity.'],
        feedback: 'A heart-rate drop with no EMG means cardiac B fibers are reaching the heart while laryngeal A fibers are not.',
        hint: 'Which fibers slow the heart?',
        sources: [read.chang],
      },
      {
        id: 'unknown-subject',
        title: 'An unknown subject',
        intro: 'Put it together: find all three readout thresholds on a subject you have not seen, with everything that shows the fibers hidden.',
        explain: [
          'In a person you would not know where the fascicles lie. You would titrate: raise the current in small steps and note where each effect appears.',
          'The ratio between thresholds is informative. A C threshold many times the A threshold is normal for a cuff; it is why reaching C fibers usually comes with laryngeal side effects.',
        ],
        steps: [
          'The practical below starts a new subject with the fibers hidden.',
          'Step the current up slowly. Use the ± buttons near each threshold.',
          'Enter the three thresholds and verify.',
        ],
        lab: { seed: 1, amplitude: 100, width: 0.5 },
        task: 'Your EMG threshold is 0.4 mA and your breathing threshold is 9 mA. What does that ratio tell you?',
        options: ['The cuff is placed wrongly', 'C fibers need about 20 times the A current: typical for a cuff', 'The breathing readout is broken', 'The subject has no C fibers'],
        correct: 1,
        why: ['A large ratio is expected from inverse recruitment, whatever the placement.', '', 'A threshold was found, so the readout works.', 'If there were no C fibers there would be no breathing response at all.'],
        feedback: 'A ratio of about 20 is what inverse recruitment predicts: C fibers sit far behind A fibers.',
        hint: 'Recall how far apart the A and C recruitment curves sit.',
        sources: [read.chang],
      },
    ],
  },
  {
    id: 'prepulse',
    title: 'Shaping the pulse',
    summary: 'A depolarising prepulse can raise the threshold of the fibers nearest the cuff, changing who fires first.',
    lessons: [
      {
        id: 'depolarizing-prepulse',
        title: 'A prepulse that hides fibers',
        intro: 'A small depolarising current just before the main pulse makes the fibers that feel it most harder to fire.',
        explain: [
          'A subthreshold depolarising prepulse slowly opens and then inactivates sodium channels. The fibers that feel the prepulse most strongly, the large fibers nearest the contact, lose the most available sodium current, so the main pulse needs more current to fire them.',
          'Grill and Mortimer (1997) showed that this can invert the current–distance relationship: with the right prepulse, fibers further away fire before the near ones. In the pig vagus, Vuckovic and colleagues (2008) compared prepulses with slowly rising pulses and anodal block for sparing large fibers.',
          'In the lab the prepulse current is fixed, in µA, while you change the main pulse. Positive is depolarising.',
        ],
        steps: [
          'The lab starts with a square 0.25 ms pulse. Find the EMG threshold.',
          'Choose Prepulse with +300 µA for 0.5 ms. Find the EMG threshold again: it rises by more than a tenth.',
          'Compare the C curve: C fibers barely move.',
        ],
        lab: { seed: 1, amplitude: 400, width: 0.25, shape: 'rect', preAmp: 300, preWidth: 0.5 },
        predict: {
          question: 'Adding a depolarising prepulse, whose threshold rises the most?',
          options: ['Large fibers near the cuff', 'Large fibers deep in the nerve', 'Small fibers near the cuff', 'C fibers'],
          answer: 0,
          reveal: 'The prepulse is strongest near the contact, and large fibers respond most to it, so they lose the most sodium current.',
        },
        task: 'Why does a depolarising prepulse raise thresholds?',
        options: ['It hyperpolarises the fibers', 'It inactivates sodium channels in the fibers it depolarises most', 'It uses up the stimulator’s charge', 'It cools the nerve'],
        correct: 1,
        why: ['It does the opposite: it depolarises.', '', 'The stimulator is not a battery that runs down within a pulse.', 'There is no thermal effect at these currents.'],
        feedback: 'Slow subthreshold depolarisation inactivates sodium channels. Less sodium current is available when the main pulse arrives.',
        hint: 'What happens to sodium channels held slightly depolarised?',
        sources: [read.grill, read.vuckovic],
      },
      {
        id: 'prepulse-limits',
        title: 'Limits of a prepulse',
        intro: 'Too weak does nothing, too strong fires the fiber by itself, and the wrong polarity does not help.',
        explain: [
          'The prepulse must stay below the threshold of the fibers it is meant to quiet. Make it too strong or too long and it fires them on its own, before the main pulse arrives.',
          'A hyperpolarising (negative) prepulse cannot inactivate sodium channels, so it does not raise thresholds the way a depolarising one does.',
          'In the pig vagus, prepulses were sensitive to small changes in amplitude, and none of the methods tested silenced large fibers completely. Of the three, prepulses kept the charge per phase within safe limits (Vuckovic 2008).',
        ],
        steps: [
          'Try +400 µA for 1 ms. The EMG threshold collapses: the prepulse is at or near threshold by itself, so a tiny main pulse, or none, fires the fibers.',
          'Try −300 µA. Compare the EMG threshold with the square pulse alone.',
          'Then the practical: raise the EMG threshold by at least 12% without firing fibers with the prepulse. The step between helping and firing is narrow.',
        ],
        lab: { seed: 1, amplitude: 500, width: 0.1, shape: 'prepulse', preAmp: 300, preWidth: 0.5 },
        task: 'With a prepulse of +400 µA for 1 ms, the EMG is present even at the lowest main-pulse current. What is happening?',
        options: ['The main pulse is too weak', 'The prepulse fires the laryngeal fibers by itself', 'The EMG readout is saturated', 'The prepulse is hyperpolarising'],
        correct: 1,
        why: ['A too-weak main pulse would give no EMG at all.', '', 'Saturation would need a large response, not one at the lowest current.', 'A positive prepulse depolarises.'],
        feedback: 'A prepulse strong enough to reach threshold fires fibers on its own. It must stay subthreshold for the fibers it should quiet.',
        hint: 'What would happen if the prepulse alone were above threshold?',
        sources: [read.vuckovic, read.grill],
      },
    ],
  },
  {
    id: 'block',
    title: 'Choosing a direction',
    summary: 'Anodes can stop spikes. With the right wiring and pulse, large fibers can be blocked while smaller ones get through, and spikes can be sent one way.',
    lessons: [
      {
        id: 'anodal-block',
        title: 'Blocking at the anode',
        intro: 'A spike that has to pass a strongly hyperpolarised stretch of nerve can be stopped there.',
        explain: [
          'Under an anode the membrane is hyperpolarised. If that is strong enough, a spike arriving from the cathode cannot depolarise the next node to threshold, and it stops. Large fibers are affected first, so there is a range of currents in which large fibers are blocked while small ones pass.',
          'Fang and Mortimer (1991) used a tripolar cuff and quasi-trapezoidal pulses for this. The pulse falls slowly at the end. A sudden end would release the hyperpolarised membrane abruptly and could fire the fiber (anode break excitation); a slow fall prevents that.',
          'The tripolar cuff puts anodes on both sides of the cathode, so spikes are blocked in both directions.',
        ],
        steps: [
          'The lab starts with a tripolar cuff and a slow-fall pulse.',
          'Raise the current. The EMG appears, then falls back to nothing as A fibers are blocked, while the heart-rate drop holds.',
          'In the 3D view, replay the pulse and watch A spikes stop at the anodes.',
        ],
        lab: { seed: 1, amplitude: 3000, width: 0.25, config: 'tripolar', shape: 'quasiTrap', decay: 0.3 },
        task: 'Why does a quasi-trapezoidal pulse end with a slow fall instead of stopping abruptly?',
        options: ['To deliver more charge', 'To avoid firing fibers as the anode’s hyperpolarisation is released', 'To shorten the stimulus artifact', 'To make conduction faster'],
        correct: 1,
        why: ['Extra charge is a cost of the slow fall, not its purpose.', '', 'The slow fall lengthens the artifact.', 'Pulse shape does not change conduction speed.'],
        feedback: 'An abrupt release of a strongly hyperpolarised membrane can trigger anode break excitation. Letting the current fall slowly avoids it.',
        hint: 'What happens to a strongly hyperpolarised membrane when the current stops suddenly?',
        sources: [read.fangA, read.vuckovic],
      },
      {
        id: 'one-way',
        title: 'One-way traffic',
        intro: 'With one anode on one side, spikes can be blocked in one direction only.',
        explain: [
          'A bipolar cuff has one cathode and one anode. Spikes heading toward the anode must pass the hyperpolarised region and, at high enough currents, are blocked. Spikes heading the other way leave freely. Sweeney and Mortimer (1986) used an asymmetric two-electrode cuff to send spikes in one direction.',
          'Which way you want depends on the goal. To reach the brain without the larynx, put the anode toward the organs. The lab offers both orientations.',
          'A monopolar cuff has no real anode nearby, but at currents far above threshold the regions on either side of the contact become hyperpolarised “virtual anodes” and can block the fibers nearest the contact in both directions.',
        ],
        steps: [
          'Choose Bipolar, cathode toward brain. Raise the current.',
          'Switch the Recruitment card between “Reaching organs” and “Reaching brain”. The organ-bound A curve drops at high current; the brain-bound one does not.',
          'Watch the 3D view: blocked spikes stop at the anode.',
        ],
        lab: { seed: 1, amplitude: 4000, width: 0.25, config: 'bipolar-cathode-brain', shape: 'quasiTrap', decay: 0.3 },
        task: 'A bipolar cuff has its cathode toward the brain and its anode toward the organs. At high current, which spikes are blocked?',
        options: ['Spikes heading to the brain', 'Spikes heading to the organs', 'Both directions', 'Neither'],
        correct: 1,
        why: ['Spikes heading to the brain leave from the cathode without passing the anode.', '', 'Only one side has an anode.', 'At high enough current the anode does block.'],
        feedback: 'The anode sits on the organ side, so organ-bound spikes must pass it and are blocked first.',
        hint: 'Which spikes have to pass the anode?',
        sources: [read.sweeney],
      },
      {
        id: 'selective-b',
        title: 'Heart without the larynx',
        intro: 'Combine what you have learned: slow the heart while keeping the larynx quiet.',
        explain: [
          'Cardiac B fibers are smaller than laryngeal A fibers, so they fire at higher currents. Reaching them normally means firing A fibers too, which shows as EMG and, in people, as hoarseness.',
          'Anodal block reverses that, in a window: at currents high enough to fire B fibers, large A fibers can be blocked on their way to the organs. The window depends on the subject and the waveform.',
          'This is a teaching model. In the pig vagus, anodal block needed the highest currents of the methods compared, and none suppressed large fibers completely (Vuckovic 2008).',
        ],
        steps: [
          'Choose wiring and pulse shape that block spikes heading to the organs.',
          'Raise the current until the heart rate falls by at least 5% while the EMG stays below 50 µV.',
          'Verify. The fiber counts are hidden; the 3D nerve is not.',
        ],
        lab: { seed: 1, amplitude: 1000, width: 0.25 },
        task: 'Why does blocking A fibers need a current window rather than just a high current?',
        options: ['Above the window the B fibers are blocked too', 'The stimulator cannot go higher', 'A fibers only block at low currents', 'There is no upper limit: higher is always better'],
        correct: 0,
        why: ['', 'The limit is physiological, not the stimulator’s.', 'Block needs high currents, above A threshold.', 'Smaller fibers block too, at higher currents.'],
        feedback: 'Block depends on size: large fibers block first, smaller ones at higher currents. The useful window lies between A block and B block.',
        hint: 'Do small fibers block too?',
        sources: [read.fangA, read.sweeney, read.vuckovic],
      },
    ],
  },
]

export const lessons: Lesson[] = modules.flatMap((m) => m.lessons)
export const moduleOf = (id: string) => modules.find((m) => m.lessons.some((l) => l.id === id))!
export const isPracticalLesson = (l: Lesson) => {
  const m = moduleOf(l.id)
  return m.lessons[m.lessons.length - 1] === l
}
