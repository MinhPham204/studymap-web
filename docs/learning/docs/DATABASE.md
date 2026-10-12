# Database Design

## Overview

The Learning Service uses a relational database (PostgreSQL recommended) to store quiz data, questions, student attempts, and results.

## Entity Relationship Diagram

```
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────────┐
│     Roadmap     │       │      Quiz       │       │      Question       │
├─────────────────┤       ├─────────────────┤       ├─────────────────────┤
│ id (PK)         │──┐    │ id (PK)         │──┐    │ id (PK)             │
│ name            │  └───>│ roadmap_id (FK) │  │    │ quiz_id (FK)        │
│ icon            │       │ title           │  └───>│ question_text       │
│ color           │       │ description     │       │ question_type       │
│ created_at      │       │ teacher_id      │       │ points              │
└─────────────────┘       │ difficulty      │       │ order_index         │
                          │ time_limit_mins │       │ code_snippet        │
┌─────────────────┐       │ passing_score   │       │ image_url           │
│     Option      │       │ max_attempts    │       │ created_at          │
├─────────────────┤       │ visible         │       │ updated_at          │
│ id (PK)         │       │ start_date      │       └─────────────────────┘
│ question_id(FK) │       │ end_date        │                │
│ option_text     │       │ status          │                │
│ is_correct      │       │ created_at      │       ┌────────┴────────────┐
│ order_index     │       │ updated_at      │       │                     │
└─────────────────┘       └─────────────────┘       ▼                     ▼
         ▲                        │         ┌─────────────────┐   ┌─────────────────┐
         │                        │         │    Option       │   │  FlaggedQuestion │
         └────────────────────────┘         └─────────────────┘   └─────────────────┘
                                  │
         ┌─────────────────────┐  │         ┌─────────────────────┐
         │    QuizAttempt      │◄─┘         │  AttemptAnswer      │
         ├─────────────────────┤            ├─────────────────────┤
         │ id (PK)             │──────────> │ id (PK)             │
         │ quiz_id (FK)        │            │ attempt_id (FK)     │
         │ student_id          │            │ question_id (FK)    │
         │ attempt_number      │            │ selected_option_id  │
         │ started_at          │            │ text_answer         │
         │ submitted_at        │            │ is_correct          │
         │ score               │            │ flagged             │
         │ percentage          │            │ points_earned       │
         │ status              │            │ answered_at         │
         │ time_spent_seconds  │            └─────────────────────┘
         │ passed              │
         └─────────────────────┘
```

## Table Definitions

### 0. Roadmap Table

Stores learning path/roadmap categories.

```sql
CREATE TABLE roadmap (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) NOT NULL UNIQUE,
    description     TEXT,
    icon            VARCHAR(50),           -- Font Awesome class (e.g., 'fa-brands fa-react')
    color           VARCHAR(20),           -- Tailwind color class (e.g., 'text-blue-500')
    bg_color        VARCHAR(20),           -- Background color (e.g., 'bg-blue-50')
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Default roadmaps
INSERT INTO roadmap (name, icon, color, bg_color) VALUES
('Frontend with ReactJS', 'fa-brands fa-react', 'text-blue-500', 'bg-blue-50'),
('Java Backend Developer', 'fa-brands fa-java', 'text-orange-500', 'bg-orange-50'),
('Learn C#', 'fa-solid fa-code', 'text-purple-500', 'bg-purple-50');
```

### 1. Quiz Table

Stores quiz metadata created by teachers.

```sql
CREATE TABLE quiz (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           VARCHAR(255) NOT NULL,
    description     TEXT,
    teacher_id      VARCHAR(100) NOT NULL,
    roadmap_id      UUID REFERENCES roadmap(id),
    difficulty      VARCHAR(20) DEFAULT 'MEDIUM',
    time_limit_mins INTEGER DEFAULT 30,
    passing_score   DECIMAL(5,2) DEFAULT 60.00,
    max_attempts    INTEGER DEFAULT 1,
    question_count  INTEGER DEFAULT 0,
    visible         BOOLEAN DEFAULT FALSE,
    start_date      TIMESTAMP,
    end_date        TIMESTAMP,
    status          VARCHAR(20) DEFAULT 'DRAFT',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    CONSTRAINT chk_difficulty CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
    CONSTRAINT chk_passing_score CHECK (passing_score >= 0 AND passing_score <= 100),
    CONSTRAINT chk_max_attempts CHECK (max_attempts >= 1)
);

CREATE INDEX idx_quiz_teacher ON quiz(teacher_id);
CREATE INDEX idx_quiz_roadmap ON quiz(roadmap_id);
CREATE INDEX idx_quiz_status ON quiz(status);
CREATE INDEX idx_quiz_visible ON quiz(visible);
CREATE INDEX idx_quiz_dates ON quiz(start_date, end_date);
```

### 2. Question Table

Stores individual questions belonging to a quiz.

```sql
CREATE TABLE question (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id         UUID NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
    question_text   TEXT NOT NULL,
    question_type   VARCHAR(30) NOT NULL,
    points          DECIMAL(5,2) DEFAULT 10.00,
    order_index     INTEGER NOT NULL,
    code_snippet    TEXT,                  -- For code-based questions
    image_url       VARCHAR(500),
    explanation     TEXT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_question_type CHECK (
        question_type IN ('MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER')
    ),
    CONSTRAINT chk_points CHECK (points >= 0)
);

CREATE INDEX idx_question_quiz ON question(quiz_id);
CREATE INDEX idx_question_order ON question(quiz_id, order_index);
```

### 3. Option Table

Stores answer options for questions.

```sql
CREATE TABLE option (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id     UUID NOT NULL REFERENCES question(id) ON DELETE CASCADE,
    option_text     TEXT NOT NULL,
    is_correct      BOOLEAN DEFAULT FALSE,
    order_index     INTEGER NOT NULL,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_option_question ON option(question_id);
```

### 4. Quiz Attempt Table

Tracks student attempts on quizzes.

```sql
CREATE TABLE quiz_attempt (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id             UUID NOT NULL REFERENCES quiz(id),
    student_id          VARCHAR(100) NOT NULL,
    attempt_number      INTEGER NOT NULL DEFAULT 1,
    started_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    submitted_at        TIMESTAMP,
    score               DECIMAL(5,2),
    percentage          DECIMAL(5,2),
    status              VARCHAR(20) DEFAULT 'IN_PROGRESS',
    time_spent_seconds  INTEGER,
    passed              BOOLEAN,

    CONSTRAINT chk_attempt_status CHECK (
        status IN ('IN_PROGRESS', 'SUBMITTED', 'TIMED_OUT', 'ABANDONED')
    ),
    CONSTRAINT uk_quiz_student_attempt UNIQUE (quiz_id, student_id, attempt_number)
);

CREATE INDEX idx_attempt_quiz ON quiz_attempt(quiz_id);
CREATE INDEX idx_attempt_student ON quiz_attempt(student_id);
CREATE INDEX idx_attempt_status ON quiz_attempt(status);
```

### 5. Attempt Answer Table

Stores individual answers for each attempt.

```sql
CREATE TABLE attempt_answer (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id          UUID NOT NULL REFERENCES quiz_attempt(id) ON DELETE CASCADE,
    question_id         UUID NOT NULL REFERENCES question(id),
    selected_option_id  UUID REFERENCES option(id),
    text_answer         TEXT,
    is_correct          BOOLEAN,
    flagged             BOOLEAN DEFAULT FALSE,  -- Student flagged for review
    points_earned       DECIMAL(5,2) DEFAULT 0,
    answered_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_attempt_question UNIQUE (attempt_id, question_id)
);

CREATE INDEX idx_answer_attempt ON attempt_answer(attempt_id);
CREATE INDEX idx_answer_question ON attempt_answer(question_id);
CREATE INDEX idx_answer_flagged ON attempt_answer(attempt_id, flagged);
```

### 6. Student Progress Table (Optional - for gamification)

Tracks student progress, XP, and streaks.

```sql
CREATE TABLE student_progress (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id      VARCHAR(100) NOT NULL UNIQUE,
    total_xp        INTEGER DEFAULT 0,
    level           INTEGER DEFAULT 1,
    day_streak      INTEGER DEFAULT 0,
    last_activity   DATE,
    quizzes_completed INTEGER DEFAULT 0,
    average_score   DECIMAL(5,2) DEFAULT 0,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_progress_student ON student_progress(student_id);
```

## Entity Classes

### Quiz Entity

```java
@Entity
@Table(name = "quiz")
public class Quiz {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private String title;
    private String description;
    private String teacherId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "roadmap_id")
    private Roadmap roadmap;

    @Enumerated(EnumType.STRING)
    private QuizDifficulty difficulty;

    private Integer timeLimitMins;
    private BigDecimal passingScore;
    private Integer maxAttempts;
    private Integer questionCount;
    private Boolean visible;
    private LocalDateTime startDate;
    private LocalDateTime endDate;

    @Enumerated(EnumType.STRING)
    private QuizStatus status;

    @OneToMany(mappedBy = "quiz", cascade = CascadeType.ALL)
    private List<Question> questions;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
    private LocalDateTime publishedAt;
}
```

### Question Entity

```java
@Entity
@Table(name = "question")
public class Question {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "quiz_id")
    private Quiz quiz;

    private String questionText;

    @Enumerated(EnumType.STRING)
    private QuestionType questionType;

    private BigDecimal points;
    private Integer orderIndex;
    private String explanation;
    private String imageUrl;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL)
    private List<Option> options;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
```

## Enums

```java
public enum QuizStatus {
    DRAFT,
    PUBLISHED,
    ARCHIVED
}

public enum QuizDifficulty {
    EASY,
    MEDIUM,
    HARD
}

public enum QuestionType {
    MULTIPLE_CHOICE,    // Multiple options, one correct answer
    TRUE_FALSE,         // True or False
    SHORT_ANSWER        // Text input (exact match)
}

public enum AttemptStatus {
    IN_PROGRESS,
    SUBMITTED,
    TIMED_OUT,
    ABANDONED
}
```

## Database Configuration

### application.yaml

```yaml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/learning_db
    username: ${DB_USERNAME}
    password: ${DB_PASSWORD}
    driver-class-name: org.postgresql.Driver
  jpa:
    hibernate:
      ddl-auto: validate
    show-sql: false
    properties:
      hibernate:
        dialect: org.hibernate.dialect.PostgreSQLDialect
        format_sql: true
```

## Indexes Strategy

| Table        | Index               | Purpose                      |
| ------------ | ------------------- | ---------------------------- |
| quiz         | idx_quiz_teacher    | Filter quizzes by teacher    |
| quiz         | idx_quiz_course     | Filter quizzes by course     |
| quiz         | idx_quiz_status     | Filter by status (published) |
| question     | idx_question_quiz   | Get questions for quiz       |
| quiz_attempt | idx_attempt_student | Get student's attempts       |
| quiz_attempt | idx_attempt_quiz    | Get all attempts for quiz    |

## Data Migration

Use Flyway or Liquibase for database migrations:

```
src/main/resources/db/migration/
├── V1__create_quiz_table.sql
├── V2__create_question_table.sql
├── V3__create_option_table.sql
├── V4__create_attempt_tables.sql
└── V5__add_indexes.sql
```
