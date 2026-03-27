# 🧬 Quantum Twin Lab — Feature Documentation

## 🧠 Overview

Quantum Twin Lab is a simulation and comparison environment that enables users to:

-   Create multiple quantum simulation configurations ("Twins")
    
-   Run parameterized simulations
    
-   Compare results across configurations
    
-   Analyze distributions, trends, and noise effects
    
-   Branch experiments like a version-controlled workflow
    

## 🧬 Core Concept: Twin

A Twin represents a complete quantum simulation profile.

### Each Twin includes:

-   Simulator (statevector, density matrix, etc.)
    
-   Noise Profile (ideal, light, device, heavy)
    
-   Metric (success probability, fidelity proxy, energy proxy)
    
-   Sweep parameters (start, end, steps)
    
-   Tags and metadata
    
-   Branch relationships
    

Think of a Twin like a Git branch for quantum experiments.

## ⚙️ Feature Breakdown

### 1️⃣ Twin Library System

Location: Right panel → Twin Library

Features:

-   View all Twins
    
-   Search by name, category, tags
    
-   Select active Twin
    
-   Compare Twins
    
-   Clone Twins
    
-   Delete Twins
    

Behavior:

-   Focus → sets active Twin
    
-   Compare → selects comparison Twin
    
-   Clone → creates branched Twin
    

### 2️⃣ Twin Branching System 🌳

Location: Branch Tree panel

Features:

-   Root Twins (no parent)
    
-   Child Twins (branched)
    
-   Visual hierarchy
    

Data Model:  
branchOf: twinId | null

Use Cases:

-   Baseline vs noisy comparison
    
-   Iterative experimentation
    
-   Version tracking
    

### 3️⃣ Simulation Engine (Frontend Mock)

Core Function:  
runTwinData(twin)

Generates:

-   Sweep data points
    
-   Best result
    
-   Distribution
    
-   Summary metrics
    

Supported Metrics:

-   successProbability
    
-   fidelityProxy
    
-   energyProxy
    

Note:  
This is a mock simulation engine and should later be replaced with Qiskit or Cirq.

### 4️⃣ Parameter Sweep System

Inputs:

-   sweepStart
    
-   sweepEnd
    
-   sweepSteps
    

Output:  
points = \[  
{ x, score, baseline, delta }  
\]

Use Cases:

-   Optimization problems
    
-   Variational algorithms
    
-   Noise analysis
    

### 5️⃣ 3D State Space Visualization 🌌

Component: StateSpace3D

Features:

-   3D probability distribution visualization
    
-   Circular spatial layout
    
-   Node size represents probability
    
-   Color-coded quantum states
    

Layers:

-   Base Twin → colored nodes
    
-   Compare Twin → grey nodes
    

### 6️⃣ Twin Comparison System ⚖️

Visual Comparison:

-   Lines connect matching states between twins
    
-   Color indicates difference:
    
    -   Red → large deviation
        
    -   Grey → small deviation
        

Logic:  
delta = absolute(base - compare)

### 7️⃣ Metrics Dashboard 📊

Location: Inspector Panel

Displays:

-   Best Score
    
-   Best X
    
-   Average Score
    
-   Noise Impact
    

Purpose:  
Quick evaluation of simulation performance

### 8️⃣ Twin Inspector (Editable Form)

Editable Fields:

-   Name
    
-   Category
    
-   Description
    
-   Simulator
    
-   Noise Profile
    
-   Metric
    
-   Shots
    
-   Sweep Range
    

Behavior:

-   Live updates
    
-   No reload required
    

### 9️⃣ Custom Twin Creator ✨

Location: Bottom Panel

Features:

-   Create new Twin
    
-   Assign parent (branch)
    
-   Add tags
    

Flow:  
Draft → Save → New Twin

### 🔟 Console System 🖥️

Location: Bottom Panel

Modes:

-   Log → execution details
    
-   Delta → comparison differences
    
-   Trace → raw sweep data
    

Example Outputs:

Log:  
\[12:30\] Twin executed: Bell Baseline  
Simulator: statevector  
Noise: ideal

Delta:  
Best-score delta: 0.0345  
Average-score delta: -0.0121

Trace:  
x=0.5, score=0.62, baseline=0.68, delta=-0.06

## 🔄 Data Flow

User Action  
↓  
Twin Updated or Selected  
↓  
runTwinData() executed  
↓  
latestRunMap updated  
↓  
UI updates:

-   3D Visualization
    
-   Metrics Panel
    
-   Console Output
    

## 🏗️ Architecture

Frontend:

-   React
    
-   React Three Fiber (3D rendering)
    
-   Local state management (Zustand-like pattern)
    

Visualization:

-   3D probability state space (nodes + connections)
    

Data:

-   In-memory simulation engine (mock)