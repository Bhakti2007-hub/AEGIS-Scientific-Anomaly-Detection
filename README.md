# AEGIS — Scientific Data Anomaly Intelligence

**Finding unusual patterns in scientific data through machine learning.**

AEGIS is a scientific data analysis platform developed to explore how machine learning can help identify unusual patterns in numerical and sensor-based datasets.

The idea behind this project is straightforward: scientific datasets can contain thousands of observations, and manually examining every measurement is not always practical. AEGIS provides a way to analyse these datasets, identify potentially abnormal observations, and explore the results through interactive visualisations.

I built this project to strengthen my understanding of machine learning, data preprocessing, backend development, and the practical use of data science in scientific computing.

---

## What does AEGIS do?

AEGIS allows users to upload a CSV dataset or explore the included demonstration dataset and perform anomaly detection.

The platform brings together data exploration and machine learning in one place.

Some of its main capabilities include:

- Uploading and previewing numerical datasets.
- Examining dataset dimensions, missing values, and basic statistics.
- Selecting numerical features for analysis.
- Detecting unusual observations using machine learning algorithms.
- Comparing different anomaly detection approaches.
- Exploring flagged observations and their feature values.
- Visualising distributions, correlations, and anomaly scores.
- Exporting analysis results and reports.

The intention is not to automatically label every unusual measurement as an error. An observation flagged by a model is a candidate for further investigation and should be interpreted in the context of the dataset.

---

## Machine Learning Approaches

The project explores three approaches to anomaly detection.

| Method | Purpose |
|---|---|
| Isolation Forest | Identifies observations that are easier to isolate from the rest of the dataset. |
| Local Outlier Factor (LOF) | Finds observations with unusually different local neighbourhood densities. |
| Z-score | Provides a statistical baseline for identifying values that differ significantly from the mean. |

Using multiple approaches makes it possible to examine how different detection methods behave on the same dataset.

The project also explores data preprocessing, feature selection, numerical scaling, and anomaly score interpretation.

**A note on evaluation:** Anomaly detection is an unsupervised task in the absence of labelled observations. Therefore, accuracy, precision, recall, and F1-score should only be reported when suitable ground-truth labels are available.

---

## Technology Stack

**Frontend**
- React
- TypeScript
- Vite
- Tailwind CSS
- Recharts

**Backend**
- Python
- FastAPI
- REST APIs

**Data Science and Machine Learning**
- Pandas
- NumPy
- Scikit-learn
- SciPy

**Development Tools**
- Git and GitHub
- VS Code

---

## Project Structure

```text
AEGIS/
│
├── backend/
│   ├── app/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   │
│   ├── datasets/
│   ├── storage/
│   ├── tests/
│   ├── requirements.txt
│   └── app.py
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   └── styles/
│   │
│   └── package.json
│
├── docs/
│   ├── architecture.md
│   └── sample-dataset.md
│
├── .gitignore
└── README.md
```

---

## Getting Started

Follow these steps to run the application locally.

### Prerequisites

Make sure you have installed:

- Python 3.10 or later
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/AEGIS-Scientific-Anomaly-Detection.git
```

```bash
cd AEGIS-Scientific-Anomaly-Detection
```

### 2. Set up the backend

Open a terminal inside the project directory.

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the backend:

```bash
python app.py
```

### 3. Set up the frontend

Open another terminal from the project root.

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal to access the frontend.

---

## Dataset

The repository includes a synthetic atmospheric sensor telemetry dataset for demonstration and testing.

It contains numerical sensor measurements and deliberately introduced unusual observations so that the anomaly detection workflow can be explored.

The dataset is synthetic and should not be interpreted as actual atmospheric research measurements.

Users can also upload their own compatible CSV datasets.

For more information, see [`docs/sample-dataset.md`](docs/sample-dataset.md).

---

## Why I Started This Project

I wanted to work on a project that connects machine learning with a practical data analysis problem rather than simply training a model and reporting its output.

Scientific and engineering applications often involve large amounts of numerical data. Understanding unusual observations can be an important part of examining data quality, monitoring systems, and identifying patterns that deserve closer attention.

Through AEGIS, I am exploring how different anomaly detection algorithms work, how their results can be presented clearly, and how a complete application can connect a Python machine learning backend with a modern frontend.

This project is also helping me improve my skills in software architecture, API integration, data visualisation, and testing.

---

## Current Development Status

AEGIS is under active development.

The repository includes the initial frontend, backend, machine learning services, demonstration dataset, documentation, and tests.

Further improvements will focus on testing the complete workflow, refining model comparisons, improving the analysis experience, and making the application easier to deploy and use.

---

## Future Improvements

Some areas I would like to explore next:

- Support for larger scientific datasets.
- Additional anomaly detection algorithms.
- Better investigation of detected anomalies.
- Performance improvements for larger datasets.
- Reproducible experiment configurations.
- Deployment and accessibility improvements.
- More extensive automated testing.

---

## Author

**Bhakti Shinde**

B.Tech Information Technology Student

Interested in Software Engineering, Data Science, Machine Learning, and Scientific Computing.

- GitHub: [Bhakti2007-hub](https://github.com/Bhakti2007-hub)
- LinkedIn: [Bhakti Shinde](https://linkedin.com/in/bhakti-shinde)

---

*Built as a learning and development project exploring machine learning for scientific data analysis.*