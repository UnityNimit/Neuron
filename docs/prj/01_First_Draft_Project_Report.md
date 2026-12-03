# A PROJECT REPORT (FIRST DRAFT)

## An Artificial Intelligence and Graph Machine Learning-Based Spatial Code Intelligence Environment for Automated Refactoring, Defect Prediction, and Dependency Analysis

**Software System Artifact:** Neuron (Spatial Code Intelligence IDE and VS Code Extension)  
**Document Stage:** First Draft Submission  
**Academic Session:** B.Tech Computer Science and Engineering (5th Semester, AY 2026-27)  
**Institution:** School of Engineering and Technology, BML Munjal University, Gurugram, Haryana, India  
**Submission Date:** September 2026  

**Submitted By:**
- Nimit Aryan (Enrollment No: 240556, Email: nimit.aryan.24cse@bmu.edu.in)
- Sejal Patil (Enrollment No: 240516, Email: sejal.patil.24cse@gmail.com)

**Under Mentorship Of:**  
Dr. Kiran Khattar  
Department of Computer Science Engineering

---

## CANDIDATE'S DECLARATION

We hereby certify that the work presented in this first draft report entitled "An Artificial Intelligence and Graph Machine Learning-Based Spatial Code Intelligence Environment for Automated Refactoring, Defect Prediction, and Dependency Analysis", submitted in partial fulfillment of the requirements for the award of the Degree of Bachelor of Technology in Computer Science and Engineering at BML Munjal University, Gurugram, having University Enrollment Numbers 240556 and 240516, is an authentic record of our own engineering work carried out during the period from July 2026 to September 2026 under the supervision of Dr. Kiran Khattar. Due acknowledgments have been made wherever external datasets, open-source libraries, or prior publications were referenced.

- Nimit Aryan (240556, nimit.aryan.24cse@bmu.edu.in)
- Sejal Patil (240516, sejal.patil.24cse@gmail.com)

**SUPERVISOR'S DECLARATION**

This is to certify that the above statement made by the candidates is correct to the best of my knowledge at the First Draft review stage.

Faculty Supervisor Name: Dr. Kiran Khattar  
Signature: ___________________________  

---

## ABSTRACT

Software systems routinely outgrow the linear file-tree abstractions offered by conventional integrated development environments. Once a repository crosses a few hundred source modules, tracing call chains, isolating high-risk functions, and relocating logic without introducing circular imports require developers to keep a fragile mental map across separate editor tabs. At the same time, predictive defect models trained on historical static metrics frequently exhibit deceptive headline accuracy while failing to catch actual minority-class bugs, and generative coding assistants often break syntax or edit unrelated files when invoked without deterministic constraints.

This first draft establishes the architectural specification, scholarly context, dataset audit, and initial experimental baseline for Neuron, a unified code intelligence platform comprising a Python analysis backend, a hardware-accelerated spatial canvas, and a modular plug-in layer. On the analytical side, we perform a formal quality audit on the NASA Metrics Data Program (MDP) JM1 repository, reducing 10,885 noisy raw records to 8,819 deduplicated modules and formulating an asymmetric inspection cost objective in which missed defects carry five times the penalty of false alarms. On the reasoning and software engineering side, we formalize codebase refactoring as a Constraint Satisfaction Problem enforced by Arc Consistency (AC-3) over Abstract Syntax Trees before any disk modification takes place. Preliminary baseline experiments confirm the severity of the majority-class recall gap, motivating the cost-sensitive gradient boosting, semantic TF-IDF NLP ensemble, and full-scale PixiJS visualization pipeline scheduled for completion in the subsequent drafts.

---

## TABLE OF CONTENTS

1. Front Matter: Declarations, Abstract, List of Figures, Abbreviations
2. Chapter 1: Introduction
3. Chapter 2: Introduction to Project (Overview, Existing System, Requirements, Feasibility)
4. Chapter 3: Literature Review (Scholarly Review, Comparison Matrix, Research Gaps and Objectives)
5. Chapter 4: Exploratory Data Analysis and Dataset Audit Plan
6. Chapter 5: Proposed System Methodology and Architecture
7. Chapter 6: Preliminary Results and Baseline Findings
8. Chapter 7: First Draft Summary and Next-Phase Work Plan
9. Bibliography

---

## LIST OF ABBREVIATIONS

| Abbreviation | Full Form |
| :--- | :--- |
| AC-3 | Arc Consistency Algorithm 3 |
| AST | Abstract Syntax Tree |
| BFS | Breadth-First Search |
| CSP | Constraint Satisfaction Problem |
| CST | Concrete Syntax Tree |
| DBSCAN | Density-Based Spatial Clustering of Applications with Noise |
| DFD | Data Flow Diagram |
| FR / NFR | Functional Requirement / Non-Functional Requirement |
| IDE | Integrated Development Environment |
| LOD | Level of Detail |
| MDP | Metrics Data Program |
| MoSCoW | Must have, Should have, Could have, Won't have |
| NLP | Natural Language Processing |
| PEAS | Performance, Environment, Actuators, Sensors |
| ReAct | Reasoning and Acting Agent Framework |
| ROC-AUC | Receiver Operating Characteristic Area Under Curve |
| TF-IDF | Term Frequency - Inverse Document Frequency |

---

## CHAPTER 1: INTRODUCTION

Software engineering tools have improved markedly in syntax highlighting, auto-completion, and containerized debugging, yet the primary metaphor for navigating code remains largely unchanged since early hierarchical directories. A developer inspecting an unfamiliar microservice or legacy backend must open individual files, jump across grep search hits, and mentally piece together how runtime execution moves between folders. When team size grows or structural complexity rises, errors tend to cluster inside a small subset of tightly coupled functions that few contributors fully understand.

Recent adoption of Large Language Model (LLM) coding assistants introduces a secondary risk. While generative models produce plausible patches rapidly, they lack structural visibility into cross-module dependency cycles and often rewrite code based on statistical token likelihood rather than verified workspace constraints. Without transaction boundaries or dependency verification, multi-file edits can silently break build graphs or inject insecure string formatting directly into database queries.

Neuron is designed to address both challenges within one coherent environment. First, it renders source directories, files, functions, and cross-stack communication endpoints as an interactive topological universe powered by hardware-accelerated graphics and force-directed physics. Second, it scores each software module using empirical complexity metrics and lexical vulnerability detectors so error-prone regions are visually prominent during architectural navigation. Third, it wraps automated code refactoring inside deterministic Abstract Syntax Tree parsers, an Arc Consistency solver, and a rate-limited snapshot vault. This first draft documents the requirement baseline, literature survey, data audit methodology, and early baseline experiments built in the opening half of the project cycle.

---

## CHAPTER 2: INTRODUCTION TO PROJECT

### 2.1 Overview

Modern full-stack applications blend multiple programming languages within a single workspace repository. A typical repository combines Python API handlers, React or TypeScript frontend components, configuration manifests, and database models. Tracking how an HTTP route or WebSocket message propagates across these boundaries requires unified parsing and clear topological representation. Our project constructs this unified view by extracting multi-language AST structures on the server or extension host, computing graph centrality and defect likelihood scores, and streaming interactive layout updates to a spatial canvas alongside a split-screen editor.

### 2.2 Existing System and Its Limitations

Existing tooling separates code editing, static vulnerability linting, dependency diagramming, and AI chat into disconnected tools. Traditional text editors such as VS Code rely on collapsible sidebar trees that conceal call relationships unless the user manually selects "Find All References" symbol by symbol. Static linters such as Flake8 or Pylint evaluate isolated syntax rules file by file, yielding high false-positive rates while overlooking cross-module fan-in or cyclomatic coupling. Standalone diagramming utilities generate static SVG dependency charts that immediately go stale after the next edit and offer zero live code interaction. Likewise, existing AI coding chat sidebars operate directly on text windows without an atomic pre-mutation snapshot vault or mathematical cycle verification. Because these tools do not share a live runtime graph state, developers waste substantial time bridging gaps manually.

### 2.3 User Requirement Analysis

Preliminary interviews with fellow student developers and project team code reviews highlighted four essential workflows that define our initial requirement set. Using the MoSCoW prioritization framework, we partitioned candidate capabilities prior to implementation:

| Req ID | Requirement Summary | Category | MoSCoW Priority |
| :--- | :--- | :--- | :--- |
| FR-01 | Parse Python, JavaScript, and TypeScript into typed AST nodes and edges | Functional | Must Have |
| FR-02 | Detect circular imports across workspace modules without infinite recursion | Functional | Must Have |
| FR-03 | Perform lossless symbol renaming and parameter refactoring via Concrete Syntax Trees | Functional | Must Have |
| FR-07 | Execute atomic file saves with pre-mutation backups and single-action rollback | Functional | Must Have |
| FR-10 | Enforce multi-file blast protection threshold before autonomous AI mutations | Functional | Must Have |
| FR-12 | Render interactive node-link spatial graphs with zoom Level of Detail filtering | Functional | Must Have |
| FR-16 | Support local offline LLM inference fallback (Ollama) alongside cloud keys | Functional | Should Have |
| FR-09 | Embed interactive terminal sessions for live execution inside the workspace | Functional | Should Have |
| FR-13 | Render animated particles along cross-stack network communication bridges | Functional | Could Have |
| NFR-01 | Maintain interactive frame rates at or above 58 FPS during pan and zoom | Non-Functional | Must Have |
| NFR-05 | Reject directory traversal file paths strictly outside the active project root | Non-Functional | Must Have |

### 2.4 Feasibility Study

1. **Technical Feasibility:** Tree-sitter provides language-agnostic parsing bindings in Python, while `@babel/parser` handles modern JSX and TypeScript cleanly in Node environments. LibCST preserves comments and formatting whitespace during Python mutations. Browser WebGL and WebGPU pipelines via PixiJS v8 easily handle thousands of 2D sprite draw calls inside modern desktop webviews, confirming that interactive spatial rendering is achievable without custom C++ OpenGL drivers.
2. **Operational Feasibility:** Supporting both a standalone Python/React environment and a standard VS Code extension ensures developers do not need to abandon familiar keybindings or project setups to adopt spatial code navigation. Fallback to local inference models allows offline execution in constrained campus or enterprise labs.
3. **Economic Feasibility:** Every core framework selected for the system, including FastAPI, Tree-sitter, LibCST, NetworkX, Scikit-Learn, XGBoost, React, and PixiJS, is permissive open-source software, imposing zero licensing expenditure during development or deployment.

---

## CHAPTER 3: LITERATURE REVIEW

The intellectual foundation of this project intersects four established subfields of software engineering and applied machine learning: static metric defect prediction, class imbalance and cost-sensitive calibration, constraint-safe software refactoring, and cognitive AI tool orchestration.

### 3.1 Review of Foundational Studies

**Static Code Attributes and Early Defect Predictors:** Menzies, Greenwald, and Frank [1] evaluated Naive Bayes and decision trees across NASA Metrics Data Program datasets containing McCabe cyclomatic and Halstead complexity attributes. Their central finding was that static attributes contain sufficient signal to guide costly inspection effort, provided evaluators move away from raw accuracy and examine probability of detection versus false-alarm rates. Subsequent empirical surveys by Hall et al. [5] reinforced that careful preprocessing and appropriate treatment of class imbalance often matter more than switching to complex classifier families.

**Data Quality Pitfalls in Software Repositories:** Gray et al. [2] inspected the raw NASA MDP releases and uncovered widespread structural defects, including identical duplicate feature vectors, constant attributes, and contradictory class labels attached to identical functions. They demonstrated that random cross-validation splits on uncleaned NASA tables leak duplicate rows between train and test partitions, inflating apparent accuracy artificially. Shepperd et al. [3] corroborated these integrity issues across multiple MDP versions and prescribed explicit deduplication and consensus filtering protocols prior to training any supervised predictor.

**Statistical Benchmarking and Imbalanced Cost Theory:** Lessmann et al. [4] executed a systematic benchmark spanning 22 classification algorithms over NASA defect datasets and observed that top-performing learners frequently cluster within narrow confidence bounds. This finding establishes the necessity of cross-validated confidence intervals before claiming algorithmic superiority. Addressing class imbalance directly, Elkan [6] derived the Bayes-optimal decision boundary theorem under unequal misclassification penalties. Under his formulation, when false negatives incur higher economic damage than false positives, lowering the decision cutoff away from the canonical 0.50 threshold minimizes expected risk. Breiman [7] introduced variance-reducing Random Forest bagging ensembles, and Chen and Guestrin [8] regularized second-order gradient boosting in XGBoost with built-in minority class gradient weighting (`scale_pos_weight`). For linear feature pruning under collinearity, Tibshirani [9] introduced the L1 Lasso penalty, shrinking redundant regression weights cleanly to zero.

**Density Anomaly Detection and Semantic Code Corpora:** Ester et al. [10] developed DBSCAN to isolate low-density structural outliers without presupposing convex spherical cluster shapes. In parallel, recent semantic code understanding work moved beyond purely numeric tabular counts when Lu et al. [11] curated CodeXGLUE, a unified benchmark pairing raw source tokens with vulnerability and defect labels. On the autonomous agent front, Yao et al. [12] introduced ReAct, interleaving chain-of-thought reasoning steps with verifiable environment observations, while Mackworth [13] formalized Arc Consistency (AC-3) to prune invalid variable domains in discrete Constraint Satisfaction Problems prior to backtracking.

### 3.2 Literature Comparison Matrix

| Ref | Author(s) & Year | Core Technique / Focus | Dataset / Domain | Primary Strengths | Identified Limitations / Gaps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [1] | Menzies et al. (2007) | Static metric Naive Bayes predictors | NASA MDP (CM1, JM1, KC1) | Showed static code metrics hold inspection signal; critiqued raw accuracy | Ignored structural dataset duplication and did not examine syntax vulnerabilities |
| [2] | Gray et al. (2011) | Empirical MDP data hygiene audit | NASA MDP Repository | Uncovered heavy duplicate ratios and label contradictions | Focused on audit diagnosis without building an end-to-end deployed ML pipeline |
| [3] | Shepperd et al. (2013) | Repository version cleaning rules | NASA Promise / MDP | Established standard cleaning pipelines and integrity checks | Did not integrate downstream cost-sensitive calibration or IDE tooling |
| [4] | Lessmann et al. (2008) | 22-classifier comparative study | 10 NASA defect sets | Used Nemenyi tests and ROC-AUC confidence bounds rigorously | Evaluated static tabular rows strictly offline; zero real-time AST visual feedback |
| [6] | Elkan (2001) | Cost-sensitive Bayes threshold theorem | General imbalanced domains | Proved optimal threshold shifts systematically under unequal penalties | Theoretical paper; left domain calibration constants open for SE inspection |
| [8] | Chen & Guestrin (2016) | Regularized gradient boosting (XGBoost) | Large tabular benchmarks | Supports sample gradient weighting (`scale_pos_weight`) and sparse splits | Requires domain feature engineering and threshold calibration on skewed code data |
| [11] | Lu et al. (2021) | CodeXGLUE source code benchmarks | Multi-language source snippets | Standardized lexical defect and security evaluation tasks | Evaluates isolated snippet sequences without workspace call-graph topology |
| [12] | Yao et al. (2023) | ReAct reasoning and action loop | Interactive tool environments | Grounds generative models in external execution observations | Does not provide graph acyclicity invariants or rate-limited snapshot rollback |

### 3.3 Identified Research Gaps and Initial Objectives

Synthesizing the comparative review exposes three clear technical gaps in current research and tooling:

1. **Disconnection Between Cleaned Structural Prediction and Cost-Optimal Decision Cutoffs:** Many software defect papers evaluate models using uncleaned NASA tables or fail to calibrate decision thresholds against asymmetric developer review costs, resulting in models with high nominal accuracy that miss most production bugs.
2. **Isolation of Tabular Complexity Metrics from Lexical Syntax Semantics:** Tabular learners flag complex functions cleanly based on branch counts, yet miss subtle one-line security bugs such as raw string SQL interpolation or unsafe `eval()` calls inside short functions. Conversely, NLP models inspect snippet syntax without tracking topological blast radius across modules.
3. **Unconstrained AI Code Editing Without Graph Verification or Spatial Visibility:** Generative coding agents typically operate over flat file buffers without topological cycle prevention (AC-3) or atomic multi-file burst rollback, while IDE interfaces fail to surface dependency graphs alongside ML risk alerts.

Based on these gaps, the first-draft objectives of Neuron are established:
- Audit and deduplicate NASA MDP JM1 cleanly, verify leakage via full-versus-deduped ablation, and calibrate a cost-sensitive ensemble minimizing asymmetric inspection penalty ($C_{\text{FN}} = 5 \cdot C_{\text{FP}}$).
- Engineer a lightweight, syntax-preserving TF-IDF NLP classifier running alongside AST parsing to catch lexical vulnerabilities in milliseconds.
- Integrate these models into an interactive PixiJS spatial workspace protected by an AC-3 Dependency Solver and an atomic pre-mutation Blast Shield.

---

## CHAPTER 4: EXPLORATORY DATA ANALYSIS AND DATASET AUDIT PLAN

### 4.1 Primary Structural Dataset: NASA MDP JM1

To ground the defect prediction component in verifiable empirical data, we acquired the NASA MDP JM1 dataset (OpenML ID 1039), derived from a real-time C ground flight software system. The raw release contains 10,885 function instances described across 21 static metrics (five McCabe control-flow counts, eight base Halstead operator/operand primitives, and eight derived Halstead volume, effort, and time estimates) paired with a binary `defects` target.

During our preliminary audit, three major data hygiene defects surfaced:
1. Five instances contained missing (`NaN`) attribute fields and were removed cleanly, leaving 10,880 complete rows.
2. Within those 10,880 rows, 2,730 rows (25.09% of the table) shared exact feature duplicates with other instances. Keeping these untouched would leak identical modules between training and evaluation folds.
3. Eighty-eight distinct identical-feature groups carried conflicting defect labels (for example, identical getters recorded mostly as clean with isolated defective marks). We resolved conflicts via consensus majority voting and collapsed exact duplicates, yielding **8,819 unique analytic software modules**: 6,815 clean modules (77.28%) and 2,004 defective modules (22.72%), establishing a 3.40 : 1 class imbalance ratio.

### 4.2 Secondary Semantic Security Corpus

Because McCabe counts cannot distinguish `cursor.execute(f"SELECT {u}")` from parameterized `cursor.execute("SELECT ?", (u,))` when both functions span five lines, we assembled a 300-snippet curated Python corpus derived from OWASP and CodeXGLUE vulnerability classes [11] balanced evenly between 150 vulnerable functions (SQL Injection, Command Execution, Path Traversal, Deserialization) and 150 hardened counterparts.

### 4.3 Preliminary Skewness Diagnosis and Preprocessing Strategy

Inspection of JM1 continuous distributions revealed severe power-law skewness. Median function size lies near 22 lines of code, while monolithic outliers exceed 3,000 lines. Pairwise Spearman correlation checks also confirm strong collinearity ($r_s > 0.85$) across Halstead volume, effort, and branch counts. Our planned preprocessing pipeline stabilizes right-tail skewness using natural logarithmic compression:

$$x_{\text{trans}} = \ln(1 + \max(0, x))$$

followed by median-and-IQR `RobustScaler` normalization so extreme legacy functions do not distort distance bounds. Six domain ratio features, including cyclomatic complexity density ($v(g)/LOC$) and essential complexity ratio ($ev(g)/v(g)$), are derived to separate complexity density from raw file size. Figures 4.1 and 4.2 document the distributional audit and dimensionality projections established at this milestone.

![Figure 4.1: NASA JM1 Exploratory Data Analysis Overview](assets/fig_eda_jm1_overview.png)
*Figure 4.1: Exploratory profiling across 8,819 audited NASA JM1 modules depicting class imbalance (6,815 clean vs. 2,004 defective), raw LOC right-tail skew, Gaussian stabilization under log1p(v), and cyclomatic complexity scaling.*

![Figure 4.2: PCA Scree Plot and Manifold Projections](assets/fig_pca_tsne_manifold.png)
*Figure 4.2: Dimensionality inspection showing five PCA components retaining over 90% variance alongside 2D PCA and t-SNE non-linear manifold overlap between clean and defective modules.*

---

## CHAPTER 5: PROPOSED SYSTEM METHODOLOGY

### 5.1 Architectural Stack Overview

Neuron separates workspace indexing, ML scoring, AI supervision, and graphical rendering into loosely coupled modules communicating over structured asynchronous messages (Figure 5.1):

- **Backend & Intelligence Tier (Python 3.11 / FastAPI):** Houses `tree-sitter` polyglot parsers, `libcst` lossless mutators, `networkx` topological graph builders, `scikit-learn` / `xgboost` predictors, and the `AgentSupervisorEngine` blast shield.
- **Standalone Spatial Canvas (React 19, PixiJS v8, D3-Force):** Renders directory suns, file planets, and function moons driven by a 24-parameter physics simulation paired with Monaco editing and native Windows ConPTY terminals (early prototype view in Figure 5.2).
- **VS Code Companion Extension (TypeScript, Babel Parser):** Brings the PixiJS WebGPU/WebGL canvas and async AST scanner directly alongside standard VS Code text tabs.

![Figure 5.1: Proposed End-to-End Neuron System Architecture](assets/fig1_system_architecture.png)
*Figure 5.1: Proposed Neuron System Architecture spanning the Desktop IDE, VS Code Extension Host, supervision guardrails, and AST/ML/ReAct engines.*

![Figure 5.2: Early Neuron Spatial Canvas and Agent Supervision Prototype](assets/ide_spatial_map.png)
*Figure 5.2: Initial desktop prototype pairing hierarchical spatial navigation with real-time structural risk nodes and interactive AI agent assistance.*

### 5.2 System Constraints and CSP Refactoring Guard

Moving code symbols manually or via an autonomous agent can easily break module imports. Following Mackworth [13], we formulate symbol migration as a discrete Constraint Satisfaction Problem $\langle X, D, C \rangle$, where variables $X$ denote candidate top-level AST declarations, domains $D$ denote workspace target modules, and constraints $C$ enforce runtime extension matching, zero destination scope collision, and global Directed Acyclic Graph preservation ($\text{Cycles} = \emptyset$). During the next phase, we will implement `ac3_validate_refactor()` using topological cycle enumeration so invalid destinations are pruned in millisecond bounds before disk writes occur.

### 5.3 Preliminary Data Flow and Supervision Plan

At this first draft milestone, the Level-0 flow begins when the user opens a repository folder. Watchdog or extension file watchers feed changed files into the AST parser, which emits typed nodes and dependency edges into in-memory `AppState`. Structural metrics pass to the ML defect scorer, and agent edit proposals route through a sliding-window Blast Shield interceptor capturing `.bak` snapshots prior to atomic temporary-swap file persistence.

---

## CHAPTER 6: PRELIMINARY RESULTS AND BASELINE FINDINGS

During the initial implementation sprint, we executed two foundational validation checks to establish quantitative baselines prior to full optimization:

1. **Deduplication Audit Baseline:** Training a standard unweighted classifier directly on the uncleaned 10,880 NASA JM1 rows produced an apparent accuracy of **81.25%** alongside a low defect recall of **16.39%**, confirming Gray et al.'s warning [2] regarding twin-row leakage and majority-class dominance.
2. **Deduplicated Majority-Class Illusion:** On the audited 8,819-row split (train $N = 7,055$, stratified holdout test $N = 1,764$), an unweighted baseline configuration running at the standard $\theta = 0.50$ cutoff yielded a misleading accuracy near 79% while catching only **14.71%** of actual defects (59 caught out of 401 test bugs, resulting in an inspection cost of 1,746 penalty units under $C_{\text{FN}} = 5$). Unweighted K-Nearest Neighbors ($k=15$) exhibited similar behavior on initial probes.

These baseline numbers prove empirically why standard off-the-shelf classification cannot be deployed blindly inside an IDE risk visualizer, directly motivating our cost-sensitive re-weighting (`scale_pos_weight`), threshold sweep calibration ($\theta^*$), DBSCAN outlier verification, and full IEEE 829 verification suite targeted for the Final Draft.

---

## CHAPTER 7: CONCLUSION AND NEXT-PHASE WORK PLAN

### 7.1 Summary of First Draft Progress

This First Draft formally defines the architectural vision, literature baseline, three concrete research gaps, cleaned NASA JM1 and CodeXGLUE dataset preparations, and CSP-constrained system design for Neuron. Baseline audits have verified the presence of 25.09% structural duplication in JM1 and confirmed the severe recall deficit exhibited by unweighted classifiers at default operating thresholds.

### 7.2 Next-Phase Work Plan

Work scheduled between the First Draft and Final Draft includes:
1. Complete mathematical feature engineering (27 metrics), PCA, Kernel PCA, and DBSCAN density anomaly evaluation on NASA JM1.
2. Benchmark all nine supervised classification paradigms plus stacked ensembles with 5-fold confidence intervals and sweep $\theta \in [0.10, 0.90]$ for minimum inspection cost.
3. Train and test the syntax-preserving TF-IDF NLP vulnerability ensemble on unseen real-world functions.
4. Complete implementation and IEEE 829 testing of the PixiJS WebGPU canvas, D3 24-parameter physics engine, AC-3 CSP guard, Blast Shield supervisor, and VS Code extension integration.

---

## BIBLIOGRAPHY

[1] T. Menzies, J. Greenwald, and A. Frank, "Data Mining Static Code Attributes to Learn Defect Predictors," IEEE Transactions on Software Engineering, vol. 33, no. 1, pp. 2-13, Jan. 2007.  
[2] D. Gray, D. Bowes, N. Davey, Y. Sun, and B. Christianson, "The Misuse of the NASA Metrics Data Program Data Sets for Automated Software Defect Prediction," in Proc. 15th Annual Conference on Evaluation & Assessment in Software Engineering (EASE), 2011, pp. 96-103.  
[3] M. Shepperd, Q. Song, Z. Sun, and C. Mair, "Data Quality: Some Comments on the NASA Software Defect Datasets," IEEE Transactions on Software Engineering, vol. 39, no. 9, pp. 1208-1215, Sept. 2013.  
[4] S. Lessmann, B. Baesens, C. Mues, and S. Pietsch, "Benchmarking Classification Models for Software Defect Prediction: A Proposed Framework and Novel Findings," IEEE Transactions on Software Engineering, vol. 34, no. 4, pp. 485-496, July 2008.  
[5] T. Hall, S. Beecham, D. Bowes, D. Gray, and S. Counsell, "A Systematic Literature Review on Fault Prediction Performance in Software Engineering," IEEE Transactions on Software Engineering, vol. 38, no. 6, pp. 1276-1304, Nov. 2012.  
[6] C. Elkan, "The Foundations of Cost-Sensitive Learning," in Proc. 17th International Joint Conference on Artificial Intelligence (IJCAI), 2001, pp. 973-978.  
[7] L. Breiman, "Random Forests," Machine Learning, vol. 45, no. 1, pp. 5-32, Oct. 2001.  
[8] T. Chen and C. Guestrin, "XGBoost: A Scalable Tree Boosting System," in Proc. 22nd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining, 2016, pp. 785-794.  
[9] R. Tibshirani, "Regression Shrinkage and Selection via the Lasso," Journal of the Royal Statistical Society Series B, vol. 58, no. 1, pp. 267-288, 1996.  
[10] M. Ester, H.-P. Kriegel, J. Sander, and X. Xu, "A Density-Based Algorithm for Discovering Clusters in Large Spatial Databases with Noise," in Proc. KDD, 1996, pp. 226-231.  
[11] S. Lu et al., "CodeXGLUE: A Machine Learning Benchmark Dataset for Code Understanding and Generation," NeurIPS Datasets and Benchmarks Track, 2021.  
[12] S. Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models," in Proc. ICLR, 2023.  
[13] A. K. Mackworth, "Consistency in Networks of Relations," Artificial Intelligence, vol. 8, no. 1, pp. 99-118, Feb. 1977.  
