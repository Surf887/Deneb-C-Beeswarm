#!/bin/bash
# Push to GitHub: Deneb-CBeeswarm

# ============================================
# PREREQUISITES
# ============================================
# 1. You have a GitHub account and a repo called "Deneb-CBeeswarm"
# 2. Git is installed locally
# 3. You've authenticated with GitHub (via SSH key or PAT)

# ============================================
# STEP 1: Initialize a local git repo (if not already done)
# ============================================
cd /path/to/your/deneb-cbeeswarm/folder
git init
git config user.name "Your Name"
git config user.email "your.email@example.com"

# ============================================
# STEP 2: Add remote and all files
# ============================================
git remote add origin https://github.com/YOUR_USERNAME/Deneb-CBeeswarm.git
# OR if using SSH:
# git remote add origin git@github.com:YOUR_USERNAME/Deneb-CBeeswarm.git

git add .
git commit -m "Initial commit: Deneb Vega spec, sample data, validation harness, documentation"

# ============================================
# STEP 3: Push to GitHub
# ============================================
git branch -M main
git push -u origin main

# Done! Your code is now on GitHub.
