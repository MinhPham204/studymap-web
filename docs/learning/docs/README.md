# Learning Service Documentation

## Overview

The **Learning Service** is a microservice built with Spring Boot 4.0.2 and Java 21 that provides quiz management functionality for an educational platform. It empowers teachers to create, manage, and publish quizzes while allowing students to take quizzes and track their progress.

## Table of Contents

1. [Architecture Overview](./ARCHITECTURE.md)
2. [Database Design](./DATABASE.md)
3. [API Documentation](./API.md)
4. [UI Screens](./UI_SCREENS.md)
5. [Getting Started](./GETTING_STARTED.md)

## Quick Links

- **Port**: `8089`
- **Context Path**: `/learning`
- **Base URL**: `http://localhost:8089/learning`

## Features

### For Teachers (Admin Dashboard)

- **Quiz Management**: Create, edit, duplicate, and delete quizzes
- **Question Types**: Multiple choice, True/False, Short answer
- **Quiz Settings**:
  - Time limits (duration in minutes)
  - Passing score percentage
  - Maximum attempts allowed per student
  - Start/End date scheduling
  - Visibility toggle (show/hide from students)
- **Roadmap Organization**: Assign quizzes to learning roadmaps (e.g., "Frontend with ReactJS", "Java Backend Developer", "Learn C#")
- **Question Editor**:
  - Rich text question input
  - Media attachment support (images)
  - Point assignment per question
  - Auto-save functionality
  - Question duplication and reordering
- **Filtering & Search**: Filter quizzes by roadmap, visibility status, and search by title

### For Students (Learning Dashboard)

- **Progress Tracking**:
  - Completed quizzes count
  - Average score across all quizzes
  - Day streak tracking
  - XP and level system
- **Quiz Browsing**:
  - View available quizzes grouped by roadmap
  - Filter by completion status (All, Completed, To Do)
  - Search quizzes by topic
- **Quiz Taking Experience**:
  - Real-time countdown timer
  - Progress bar showing completion
  - Question palette for navigation
  - Flag questions for review
  - Auto-save answers
  - Code snippet display support
- **Results & History**:
  - Instant score display after submission
  - Pass/Fail status with visual indicators
  - Attempt history with dates
  - Review answers with explanations
  - Retake option (if attempts remaining)

## UI Screens

| Screen            | Description                                           | User Role |
| ----------------- | ----------------------------------------------------- | --------- |
| Teacher Dashboard | Manage all quizzes with filtering and search          | Teacher   |
| Quiz Editor       | Create/edit quiz with question management             | Teacher   |
| Student Dashboard | Browse quizzes grouped by roadmap with progress stats | Student   |
| Quiz Taking       | Interactive quiz interface with timer and navigation  | Student   |

## Technology Stack

| Component         | Technology                |
| ----------------- | ------------------------- |
| Framework         | Spring Boot 4.0.2         |
| Language          | Java 21                   |
| Build Tool        | Maven                     |
| Database          | PostgreSQL (recommended)  |
| ORM               | Spring Data JPA           |
| API Documentation | OpenAPI 3.0               |
| Frontend          | TailwindCSS, Font Awesome |

## Project Structure

```
learning-service/
├── src/main/java/com/memap/learningservice/
│   ├── controller/     # REST API controllers
│   ├── domain/         # Entity classes
│   ├── dto/            # Data Transfer Objects
│   ├── exception/      # Custom exceptions and handlers
│   ├── repository/     # Data access layer
│   └── service/        # Business logic layer
├── src/main/resources/
│   └── application.yaml
└── docs/               # Documentation
```

## Contact

For questions or support, please contact the development team.
