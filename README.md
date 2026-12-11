# Field & Fiber

Interactive neuromodulation labs that run in your browser: **[fieldandfiber.aneeshdeshpande.dev](https://fieldandfiber.aneeshdeshpande.dev/)**

The same site is also at [aneeshd98.github.io/subthalamic-lab](https://aneeshd98.github.io/subthalamic-lab/), for networks that open the main address only in an isolated browser that forgets progress. The `aneeshd98.github.io` repository rebuilds that copy from `main` every hour. Progress is saved separately at each address.

| Lab | Status |
|---|---|
| **[Subthalamic Lab](https://fieldandfiber.aneeshdeshpande.dev/subthalamic/)**: deep brain stimulation sensing | Live |
| **[Vagus Lab](https://fieldandfiber.aneeshdeshpande.dev/vagus/)**: fiber-selective nerve stimulation | Live: 5 modules, 14 lessons, graded practicals, free lab |

## Subthalamic Lab

An interactive course on **deep brain stimulation (DBS) sensing**.

**[Start the course →](https://fieldandfiber.aneeshdeshpande.dev/subthalamic/)**

You work with live, simulated local field potentials (LFPs) from two DBS leads, next to a 3D brain where the target nucleus glows with the patient's activity. Along the way you find the beta contacts, watch levodopa and movement change beta, deal with stimulation artifacts, run a monopolar review, close the loop with adaptive DBS, plan a focused-ultrasound lesion and tune a seizure detector for responsive stimulation in epilepsy. One lesson uses a real subthalamic recording, OFF and ON levodopa.

- 8 modules, 25 lessons, each with a guide, a hands-on experiment and a checkpoint
- Graded practicals, scored from your own recorded samples, so guessing doesn't pass
- A final assessment with three virtual patients you haven't met
- Progress is saved in your browser

> Teaching simulation only. It doesn't model any specific device and must not be used for clinical decisions or to choose stimulation settings. The physiology has not yet had a clinical review.

## What's in this repo

| Folder | What it is |
|---|---|
| [`dbs-learn/`](dbs-learn/) | Subthalamic Lab: a React + Three.js app with a Web Worker simulator. Its [README](dbs-learn/README.md) has the full syllabus, how it works, data sources and known simplifications. `dbs-learn/home/` is the Field & Fiber landing page. |
| [`leetcode/`](leetcode/), [`linkedlist/`](linkedlist/) | Older C practice code, kept here from when this repo was called `coding-practice`. |

## Run it locally

Requires Node.js 22 or newer.

```sh
cd dbs-learn
npm install
npm run dev   # http://127.0.0.1:5173
```

Pushes to `main` are tested and deployed to GitHub Pages by [`.github/workflows/dbs-learn.yml`](.github/workflows/dbs-learn.yml).

## Data and credits

Brain surfaces are from Cortex Atlas anatomy (CC BY-SA 4.0), the MRI slice from the ICBM 152 2009c template, and the real STN recording from OpenNeuro ds004998 (Rassoulou et al., *Scientific Data* 2024, CC0). Full attributions are in [`dbs-learn/README.md`](dbs-learn/README.md#data).
