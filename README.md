# AtomQuest Goal Intelligence Platform

> **A Production-Grade Enterprise Goal Setting & Workforce Intelligence Platform**
> Built for **AtomQuest Hackathon 1.0** to modernize organizational goal management, performance tracking, quarterly check-ins, and workforce alignment through a scalable digital platform.

🌐 **Live Demo:**
[AtomQuest Goal Intelligence Platform](https://atom-quest-goal-intelligence-platfo.vercel.app/?utm_source=chatgpt.com)

---

## Executive Overview

Traditional goal management inside organizations often relies on fragmented systems such as spreadsheets, emails, and offline review cycles. These methods create operational blind spots, delayed reviews, inconsistent tracking, and limited visibility across departments.

AtomQuest Goal Intelligence Platform solves this problem through a centralized enterprise-grade workforce intelligence system that enables:

* Structured goal lifecycle management
* Role-based approval workflows
* Quarterly achievement tracking
* Shared KPI synchronization
* Real-time progress monitoring
* Audit-ready governance
* Escalation intelligence
* Advanced organizational analytics

The platform was architected as a scalable SaaS-style enterprise solution with production-oriented workflows, modular architecture, secure access controls, and immersive operational dashboards.

---

# Problem Statement Alignment

This solution was developed specifically for the **“In-House Goal Setting & Tracking Portal”** hackathon problem statement. 

The system fully addresses:

* Goal creation & approval lifecycle
* Quarterly check-ins
* Shared departmental KPIs
* Validation enforcement
* Role-based dashboards
* Audit trail tracking
* Reporting & exports
* Escalation workflows
* Analytics & governance

---

# Core Highlights

## Enterprise Workflow Engine

Complete employee → manager → admin lifecycle with structured approval flows and locked goal governance.

## Intelligent Goal Tracking

Supports multiple Unit of Measurement (UoM) systems:

* Numeric (Higher is Better)
* Numeric (Lower is Better)
* Timeline-Based
* Zero-Based Success Metrics

## Workforce Intelligence

Real-time analytics, department visibility, completion monitoring, and progress intelligence dashboards.

## Shared Goal Synchronization

Departmental KPIs can be pushed to multiple employees with centralized achievement propagation.

## Audit & Governance

Every critical operation is logged with:

* actor tracking
* timestamps
* old/new value diffs
* approval history

## Escalation Intelligence

Rule-based escalation workflows for overdue submissions, delayed approvals, and incomplete quarterly reviews.

---

# Technology Stack

## Frontend

* React 18
* TypeScript
* Vite 5
* Tailwind CSS
* Lucide React Icons

## Backend / BaaS

* Supabase
* PostgreSQL 15
* Supabase Auth
* Realtime Subscriptions
* Row Level Security (RLS)

## Infrastructure

* Vercel Deployment
* Supabase Cloud
* CDN Delivery
* HTTPS Secure Hosting

---

# System Architecture

The platform follows a layered enterprise architecture model consisting of:

## Presentation Layer

* Employee Portal
* Manager Portal
* Admin Portal

## Core Services

* Goal Lifecycle Engine
* Progress Computation Engine
* Escalation Engine
* Shared Goal Synchronization
* Audit Intelligence

## Infrastructure Layer

* PostgreSQL Database
* Realtime Event Subscriptions
* Authentication & Authorization
* Edge Functions

The architecture diagram and system flow were designed to emulate modern enterprise SaaS systems. 

---

# Role-Based Access System

## Employee Portal

Employees can:

* Create goals
* Define targets & weightage
* Submit goal sheets
* Perform quarterly check-ins
* Track progress
* Receive notifications
* Monitor achievement status

---

## Manager Portal

Managers can:

* Review submissions
* Inline-edit targets & weightage
* Approve / reject / return goals
* Monitor team performance
* Add structured check-in comments
* Track departmental completion

---

## Admin / HR Portal

Admins can:

* Unlock goals
* Manage cycles
* Push shared KPIs
* Configure escalation rules
* Access organization-wide analytics
* Export reports
* Review audit trails
* Monitor governance compliance

---

# Key Features

## Goal Lifecycle Workflow

```text
Draft
→ Submitted
→ Under Review
→ Approved & Locked
```

Additional flows:

* Rework Required
* Rejection Handling
* Admin Unlock & Re-edit

---

# Validation Engine

The platform enforces all required business constraints:

| Validation Rule                | Enforcement |
| ------------------------------ | ----------- |
| Total Weightage = 100%         | Mandatory   |
| Minimum Goal Weightage = 10%   | Mandatory   |
| Maximum Goals per Employee = 8 | Mandatory   |

Real-time intelligent validation prevents inconsistent submissions.

---

# Quarterly Check-In Engine

Supported review windows:

* Q1
* Q2
* Q3
* Q4 / Annual

Employees submit:

* planned targets
* actual achievements
* progress status
* completion updates

Managers perform:

* structured reviews
* comments
* approvals

---

# Progress Computation Engine

## Min (Higher is Better)

\text{Progress}=\frac{\text{Achievement}}{\text{Target}}\times100

---

## Max (Lower is Better)

\text{Progress}=\frac{\text{Target}}{\text{Achievement}}\times100

---

## Timeline-Based

Completion evaluated against target deadline.

---

## Zero-Based Metrics

Success achieved only when metric value equals zero.

---

# Shared Goal Intelligence

One of the platform’s most advanced features.

Managers/Admins can:

* create organization-wide KPIs
* distribute them to multiple employees

Employees:

* can modify only weightage
* cannot modify target/title

Primary owner updates automatically synchronize across linked goals.

---

# Audit Trail System

Every critical action is logged:

* approvals
* rejections
* unlocks
* submissions
* check-ins
* updates

Audit logs include:

* actor identity
* timestamp
* entity affected
* old vs new values
* action description

This enables enterprise-grade governance and traceability.

---

# Analytics & Reporting

The analytics engine provides:

* organization-wide progress visibility
* department performance insights
* completion heatmaps
* manager effectiveness monitoring
* goal distribution analysis
* quarterly trend visualization
* escalation tracking
* workforce alignment monitoring

---

# Notifications & Escalations

## Real-Time Notifications

* approvals
* reminders
* check-in updates
* escalation alerts

## Escalation Workflows

Automated escalation chain:

```text
Employee → Manager → HR / Skip-Level
```

Triggered for:

* delayed submissions
* missed approvals
* overdue check-ins

---

# Database Design

The platform contains a relational PostgreSQL schema with:

* profiles
* departments
* goals
* goal_checkins
* notifications
* audit_logs
* shared_goal_links
* escalation_rules
* escalation_logs
* thrust_areas
* goal_cycles

The schema supports:

* scalable querying
* referential integrity
* role-based access control
* realtime subscriptions

---

# Security & Governance

## Authentication

* Supabase Auth
* JWT-based sessions
* Persistent login state

## Authorization

* Row Level Security (RLS)
* Role-based permissions
* Restrictive access policies

## Auditability

* immutable activity logs
* approval history
* change tracking

---

# UI / UX Philosophy

The platform was intentionally designed to avoid:

* generic admin dashboards
* repetitive card-heavy layouts
* template-like UI systems

Instead, the product emphasizes:

* operational workflows
* immersive dark theme
* premium enterprise aesthetics
* cinematic transitions
* responsive layouts
* modern interaction design

Theme Direction:

* matte black
* graphite
* obsidian gray
* subtle gradients
* enterprise typography hierarchy

---

# Deployment Architecture

## Frontend Hosting

* Vercel
* CDN delivery
* SPA routing

## Backend Infrastructure

* Supabase Cloud
* PostgreSQL
* Auth
* Realtime
* Edge Functions

---

# Local Development Setup

## Clone Repository

```bash
git clone YOUR_REPOSITORY_URL
cd atomquest-goal-intelligence-platform
```

---

## Install Dependencies

```bash
npm install
```

---

## Environment Variables

Create:

```text
.env
```

Add:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

---

## Run Development Server

```bash
npm run dev
```

---

## Production Build

```bash
npm run build
```

---

# Demo Credentials

| Role         | Email                                                   | Password     |
| ------------ | ------------------------------------------------------- | ------------ |
| Admin / HR   | [admin@atomquest.com](mailto:admin@atomquest.com)       | Admin@123    |
| Manager (L1) | [manager@atomquest.com](mailto:manager@atomquest.com)   | Manager@123  |
| Employee     | [employee@atomquest.com](mailto:employee@atomquest.com) | Employee@123 |

---

# Project Goals

The objective was not simply to build a CRUD portal, but to simulate a realistic enterprise workforce intelligence platform with:

* operational maturity
* scalable architecture
* governance thinking
* production-grade UX
* organizational visibility
* modern SaaS experience

---

# Future Scope

Potential future enhancements include:

* Microsoft Entra ID Integration
* Microsoft Teams Adaptive Cards
* AI-powered workforce insights
* Predictive performance analytics
* Mobile applications
* Advanced workflow automation
* Organizational health intelligence
* NLP-powered review summaries

---

# Hackathon Submission Deliverables

Included:

* Live hosted platform
* Source code repository
* Architecture diagram
* Multi-role demo credentials
* Responsive production-ready UI
* End-to-end workflow implementation

---

# Conclusion

AtomQuest Goal Intelligence Platform demonstrates how enterprise performance management systems can evolve from fragmented manual workflows into intelligent, real-time, governance-ready operational platforms.

The system combines:

* structured goal orchestration
* analytics-driven visibility
* scalable architecture
* immersive UX
* workforce intelligence

into a unified enterprise solution designed for modern organizations.
