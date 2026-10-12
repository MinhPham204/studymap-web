# Implementation Plan

This document outlines the phased approach to implement the Learning Service, progressing from mock data to full production-ready implementation.

## Microservices Architecture

This Learning Service is part of a microservices ecosystem:

| Service              | Responsibility                                         |
| -------------------- | ------------------------------------------------------ |
| **Profile Service**  | User authentication, JWT token issuance, user profiles |
| **Roadmap Service**  | Roadmap CRUD operations, roadmap listings              |
| **Learning Service** | Quiz management, quiz attempts, scoring (this service) |

> **Note:** This service does NOT manage roadmaps or authentication directly. It:
>
> - Validates JWT tokens issued by Profile Service
> - References `roadmap_id` from Roadmap Service
> - Focuses solely on quiz-related functionality

## Overview

| Phase   | Focus                       | Duration | Data Source             |
| ------- | --------------------------- | -------- | ----------------------- |
| Phase 1 | Project Setup & Mock APIs   | 1 week   | In-memory / Static JSON |
| Phase 2 | Database Integration        | 1 week   | PostgreSQL              |
| Phase 3 | Business Logic & Validation | 1 week   | Real Data               |
| Phase 4 | Security & Authentication   | 1 week   | Real Data + JWT         |
| Phase 5 | Testing & Optimization      | 1 week   | Real Data               |

---

## Phase 1: Project Setup & Mock APIs

**Goal:** Set up project structure and create mock APIs for frontend integration testing.

### 1.1 Project Configuration

- [ ] Add dependencies to `pom.xml`:

  ```xml
  <!-- Spring Data JPA (prepare for Phase 2) -->
  <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-data-jpa</artifactId>
  </dependency>

  <!-- Validation -->
  <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-validation</artifactId>
  </dependency>

  <!-- H2 for mock data -->
  <dependency>
      <groupId>com.h2database</groupId>
      <artifactId>h2</artifactId>
      <scope>runtime</scope>
  </dependency>
  ```

- [ ] Configure `application.yaml` for development profile

### 1.2 Create DTO Classes

**Request DTOs:**

- [ ] `CreateQuizRequest`
- [ ] `UpdateQuizRequest`
- [ ] `CreateQuestionRequest`
- [ ] `SaveAnswerRequest`
- [ ] `SubmitQuizRequest`

**Response DTOs:**

- [ ] `QuizResponse` (teacher view with `isCorrect`)
- [ ] `QuizStudentResponse` (student view without `isCorrect`)
- [ ] `QuestionResponse`
- [ ] `OptionResponse`
- [ ] `AttemptResponse`
- [ ] `SubmitResultResponse`
- [ ] `StudentProgressResponse`
- [ ] `RoadmapResponse`

### 1.3 Create Mock Controllers

```
controller/
├── QuizController.java          # Quiz CRUD operations
├── QuestionController.java      # Question management
├── AttemptController.java       # Quiz taking & submission
└── StudentProgressController.java
```

> **Note:** Roadmaps are managed by Roadmap Service. This service only stores `roadmap_id` as a reference.

**Endpoints to implement with mock data:**

| Priority | Endpoint                              | Method | Description                 |
| -------- | ------------------------------------- | ------ | --------------------------- |
| P0       | `/api/v1/quizzes`                     | POST   | Create quiz                 |
| P0       | `/api/v1/quizzes/{id}`                | GET    | Get quiz details            |
| P0       | `/api/v1/quizzes/my-quizzes`          | GET    | Teacher's quizzes           |
| P0       | `/api/v1/quizzes/available`           | GET    | Student's available quizzes |
| P0       | `/api/v1/quizzes/{id}/questions`      | POST   | Add question                |
| P0       | `/api/v1/quizzes/{id}/attempts`       | POST   | Start attempt               |
| P0       | `/api/v1/attempts/{id}/answers/{qId}` | PUT    | Save answer                 |
| P0       | `/api/v1/attempts/{id}/submit`        | POST   | Submit quiz                 |
| P1       | `/api/v1/quizzes/{id}/visibility`     | PUT    | Toggle visibility           |
| P1       | `/api/v1/attempts/{id}/review`        | GET    | Review completed attempt    |
| P1       | `/api/v1/students/me/progress`        | GET    | Student progress            |

### 1.4 Mock Data Service

Create `MockDataService.java` with static data:

```java
@Service
public class MockDataService {

    private List<Quiz> quizzes = new ArrayList<>();
    private Map<String, List<QuizAttempt>> studentAttempts = new HashMap<>();

    @PostConstruct
    public void initMockData() {
        // Initialize sample quizzes with questions
        // roadmap_id references Roadmap Service (e.g., "1", "2", "3")
        Quiz quiz1 = Quiz.builder()
            .id("1")
            .title("React Basics")
            .roadmapId("1")  // Reference to Roadmap Service
            .teacherId("teacher-001")
            .build();
        quizzes.add(quiz1);

        // Add more sample quizzes...
    }
}
```

> **Note:** `roadmapId` is just a reference ID. Roadmap details are fetched from Roadmap Service by the frontend.

### 1.5 Deliverables

- [ ] All mock endpoints returning valid JSON
- [ ] Frontend can integrate with mock APIs
- [ ] Postman collection for API testing
- [ ] Basic error responses working

---

## Phase 2: Database Integration

**Goal:** Replace mock data with real PostgreSQL database.

### 2.1 Database Setup

- [ ] Add PostgreSQL dependency:

  ```xml
  <dependency>
      <groupId>org.postgresql</groupId>
      <artifactId>postgresql</artifactId>
      <scope>runtime</scope>
  </dependency>
  ```

- [ ] Configure database connection in `application.yaml`
- [ ] Set up Flyway for migrations

### 2.2 Create Entity Classes

```
domain/
├── Quiz.java           # Contains roadmap_id as String reference
├── Question.java
├── Option.java
├── QuizAttempt.java
├── AttemptAnswer.java
└── StudentProgress.java
```

> **Note:** No `Roadmap.java` entity - roadmaps are managed by Roadmap Service. Quiz stores `roadmapId` as a String/UUID reference.

**Entity Relationships:**

```
[Roadmap Service] ←─── roadmap_id ───┐
                                     │
                               Quiz (1) ──── (N) Question (1) ──── (N) Option
                                 │
                                 └──── (N) QuizAttempt (1) ──── (N) AttemptAnswer
```

### 2.3 Create Repository Interfaces

```
repository/
├── QuizRepository.java
├── QuestionRepository.java
├── OptionRepository.java
├── QuizAttemptRepository.java
├── AttemptAnswerRepository.java
└── StudentProgressRepository.java
```

> **Note:** No `RoadmapRepository` - roadmaps are external to this service.

**Custom Queries:**

```java
public interface QuizRepository extends JpaRepository<Quiz, UUID> {

    List<Quiz> findByTeacherIdOrderByCreatedAtDesc(String teacherId);

    @Query("SELECT q FROM Quiz q WHERE q.visible = true AND q.status = 'PUBLISHED' " +
           "AND (q.startDate IS NULL OR q.startDate <= :now) " +
           "AND (q.endDate IS NULL OR q.endDate >= :now)")
    List<Quiz> findAvailableQuizzes(@Param("now") LocalDateTime now);

    List<Quiz> findByRoadmapIdAndVisibleTrue(UUID roadmapId);
}

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, UUID> {

    List<QuizAttempt> findByQuizIdAndStudentIdOrderByAttemptNumberDesc(UUID quizId, String visitorId);

    int countByQuizIdAndStudentId(UUID quizId, String studentId);

    Optional<QuizAttempt> findByIdAndStudentId(UUID attemptId, String studentId);
}
```

### 2.4 Database Migrations

```
src/main/resources/db/migration/
├── V1__create_quiz_table.sql           # Includes roadmap_id as VARCHAR/UUID reference
├── V2__create_question_table.sql
├── V3__create_option_table.sql
├── V4__create_quiz_attempt_table.sql
├── V5__create_attempt_answer_table.sql
├── V6__create_student_progress_table.sql
└── V7__add_indexes.sql
```

> **Note:** No roadmap tables - Quiz table has `roadmap_id` column that references Roadmap Service.

### 2.5 Refactor Controllers

- [ ] Replace `MockDataService` with actual repositories
- [ ] Inject repositories into controllers/services
- [ ] Update all endpoints to use real data

### 2.6 Deliverables

- [ ] All tables created in PostgreSQL
- [ ] Data persists across restarts
- [ ] Migration scripts versioned
- [ ] No more mock data dependencies

---

## Phase 3: Business Logic & Validation

**Goal:** Implement core business rules and input validation.

### 3.1 Create Service Layer

```
service/
├── QuizService.java
├── QuestionService.java
├── AttemptService.java
├── ScoringService.java
└── StudentProgressService.java
```

> **Note:** No `RoadmapService` - roadmap operations are handled by Roadmap Service.

### 3.2 Implement Business Rules

**QuizService:**

- [ ] Quiz can only be edited in DRAFT status
- [ ] Quiz must have at least 1 question to publish
- [ ] Validate start/end dates
- [ ] Calculate total points from questions

**AttemptService:**

- [ ] Check max attempts before starting
- [ ] Validate quiz availability (dates, visibility)
- [ ] Enforce time limit
- [ ] Auto-submit on timeout
- [ ] Prevent answer changes after submission

**ScoringService:**

- [ ] Calculate score for multiple choice
- [ ] Calculate score for true/false
- [ ] Calculate score for short answer (exact match)
- [ ] Determine pass/fail status
- [ ] **Never expose correct answers during quiz**

```java
@Service
public class ScoringService {

    public SubmitResultResponse scoreAttempt(QuizAttempt attempt) {
        List<AttemptAnswer> answers = attempt.getAnswers();
        Quiz quiz = attempt.getQuiz();

        int correctCount = 0;
        BigDecimal totalPoints = BigDecimal.ZERO;
        List<QuestionFeedback> feedback = new ArrayList<>();

        for (Question question : quiz.getQuestions()) {
            AttemptAnswer answer = findAnswer(answers, question.getId());
            boolean isCorrect = evaluateAnswer(question, answer);

            if (isCorrect) {
                correctCount++;
                totalPoints = totalPoints.add(question.getPoints());
            }

            // Only include correct answer AFTER submission
            feedback.add(buildFeedback(question, answer, isCorrect));
        }

        BigDecimal percentage = calculatePercentage(totalPoints, quiz.getTotalPoints());
        boolean passed = percentage.compareTo(quiz.getPassingScore()) >= 0;

        return SubmitResultResponse.builder()
            .score(totalPoints)
            .percentage(percentage)
            .passed(passed)
            .correctAnswers(correctCount)
            .feedback(feedback)  // Contains correct answers only after submit
            .build();
    }
}
```

### 3.3 Input Validation

Add validation annotations to DTOs:

```java
public class CreateQuizRequest {
    @NotBlank(message = "Title is required")
    @Size(max = 255, message = "Title must be less than 255 characters")
    private String title;

    @NotNull(message = "Time limit is required")
    @Min(value = 1, message = "Time limit must be at least 1 minute")
    @Max(value = 180, message = "Time limit cannot exceed 180 minutes")
    private Integer timeLimitMins;

    @NotNull(message = "Passing score is required")
    @DecimalMin(value = "0", message = "Passing score must be at least 0")
    @DecimalMax(value = "100", message = "Passing score cannot exceed 100")
    private BigDecimal passingScore;

    @Min(value = 1, message = "Max attempts must be at least 1")
    private Integer maxAttempts = 1;
}
```

### 3.4 Custom Exceptions

```java
// Quiz-specific exceptions (mapped to error codes)
public class QuizNotFoundException extends AppException { }           // 3501
public class QuizAlreadySubmittedException extends AppException { }   // 3502
public class QuizTimeExpiredException extends AppException { }        // 3503
public class MaxAttemptsExceededException extends AppException { }    // 3504
public class QuizNotAvailableException extends AppException { }       // 3505
public class QuizNotYetStartedException extends AppException { }      // 3506
public class QuizAlreadyEndedException extends AppException { }       // 3507
public class AttemptNotSubmittedException extends AppException { }    // 3508
```

### 3.5 Deliverables

- [ ] All business rules enforced
- [ ] Input validation with clear error messages
- [ ] Service layer properly separated
- [ ] Unit tests for scoring logic
- [ ] Correct answers never exposed during quiz

---

## Phase 4: Security & Authentication

**Goal:** Secure APIs with JWT authentication and role-based access.

### 4.1 Security Configuration

- [ ] Add Spring Security dependency
- [ ] Configure JWT filter to validate tokens issued by **Profile Service**
- [ ] Extract user info (userId, role) from JWT claims
- [ ] Set up role-based access (TEACHER, STUDENT)

> **Authentication Flow:**
>
> 1. User authenticates with Profile Service → receives JWT
> 2. User calls Learning Service APIs with JWT in header
> 3. Learning Service validates JWT signature (shared secret or public key)
> 4. Learning Service extracts `userId` and `role` from token

### 4.2 Endpoint Security Matrix

| Endpoint                         | Method | TEACHER    | STUDENT         | Notes             |
| -------------------------------- | ------ | ---------- | --------------- | ----------------- |
| `/api/v1/quizzes`                | POST   | ✅         | ❌              | Create            |
| `/api/v1/quizzes/{id}`           | GET    | ✅ (full)  | ✅ (no answers) | Different views   |
| `/api/v1/quizzes/{id}`           | PUT    | ✅ (owner) | ❌              | Update            |
| `/api/v1/quizzes/{id}`           | DELETE | ✅ (owner) | ❌              | Delete            |
| `/api/v1/quizzes/my-quizzes`     | GET    | ✅         | ❌              | Teacher's quizzes |
| `/api/v1/quizzes/available`      | GET    | ❌         | ✅              | Student's quizzes |
| `/api/v1/quizzes/{id}/questions` | POST   | ✅ (owner) | ❌              | Add question      |
| `/api/v1/quizzes/{id}/attempts`  | POST   | ❌         | ✅              | Start attempt     |
| `/api/v1/attempts/{id}/submit`   | POST   | ❌         | ✅ (owner)      | Submit            |
| `/api/v1/attempts/{id}/review`   | GET    | ❌         | ✅ (owner)      | After submit only |

### 4.3 Owner Validation

```java
@Service
public class QuizService {

    public Quiz updateQuiz(UUID quizId, UpdateQuizRequest request, String teacherId) {
        Quiz quiz = quizRepository.findById(quizId)
            .orElseThrow(() -> new QuizNotFoundException());

        // Verify ownership
        if (!quiz.getTeacherId().equals(teacherId)) {
            throw new AccessDeniedException("You don't own this quiz");
        }

        // Verify editable status
        if (quiz.getStatus() != QuizStatus.DRAFT) {
            throw new QuizNotEditableException("Only DRAFT quizzes can be edited");
        }

        // Update fields...
        return quizRepository.save(quiz);
    }
}
```

### 4.4 Secure Answer Data (CRITICAL)

**Two separate response DTOs:**

```java
// For TEACHER - includes correct answers
public class QuestionTeacherResponse {
    private UUID id;
    private String questionText;
    private List<OptionTeacherResponse> options; // includes isCorrect
}

// For STUDENT - NO correct answers
public class QuestionStudentResponse {
    private UUID id;
    private String questionText;
    private List<OptionStudentResponse> options; // NO isCorrect field
}
```

**Controller returns different DTOs based on role:**

```java
@GetMapping("/quizzes/{quizId}")
public ApiResponse<?> getQuiz(@PathVariable UUID quizId, Authentication auth) {
    Quiz quiz = quizService.getQuiz(quizId);

    if (hasRole(auth, "TEACHER") && quiz.getTeacherId().equals(getUserId(auth))) {
        return ApiResponse.success(quizMapper.toTeacherResponse(quiz));  // With answers
    } else {
        return ApiResponse.success(quizMapper.toStudentResponse(quiz));  // Without answers
    }
}
```

### 4.5 Deliverables

- [ ] All endpoints secured with JWT
- [ ] Role-based access working
- [ ] Owner validation for mutations
- [ ] **Correct answers NEVER exposed to students during quiz**
- [ ] Review endpoint only works after submission

---

## Phase 5: Testing & Optimization

**Goal:** Ensure quality and optimize performance.

### 5.1 Unit Tests

```
src/test/java/com/memap/learningservice/
├── service/
│   ├── QuizServiceTest.java
│   ├── ScoringServiceTest.java
│   └── AttemptServiceTest.java
├── controller/
│   ├── QuizControllerTest.java
│   └── AttemptControllerTest.java
└── repository/
    └── QuizRepositoryTest.java
```

**Critical Tests:**

- [ ] ScoringService calculates correctly
- [ ] Student response never contains `isCorrect`
- [ ] Max attempts enforcement
- [ ] Time limit enforcement
- [ ] Review endpoint blocked before submission

### 5.2 Integration Tests

- [ ] Full quiz lifecycle (create → publish → attempt → submit → review)
- [ ] Teacher creates quiz with questions
- [ ] Student takes quiz without seeing answers
- [ ] Student submits and sees correct answers
- [ ] Retake with attempt limit

### 5.3 Performance Optimization

**Database:**

- [ ] Add indexes for common queries
- [ ] Optimize N+1 queries with `@EntityGraph`
- [ ] Implement pagination for list endpoints

**Caching:**

- [ ] Cache roadmap list
- [ ] Cache published quiz details (without answers)

### 5.4 API Documentation

- [ ] Add OpenAPI/Swagger annotations
- [ ] Document security requirements
- [ ] Create Postman collection

### 5.5 Deliverables

- [ ] 85%+ test coverage
- [ ] API response time < 200ms
- [ ] Swagger documentation live
- [ ] Security audit passed

---

## Implementation Checklist

### Phase 1 Files (Mock)

| File                                     | Status |
| ---------------------------------------- | ------ |
| `dto/request/CreateQuizRequest.java`     | ⬜     |
| `dto/request/CreateQuestionRequest.java` | ⬜     |
| `dto/request/SaveAnswerRequest.java`     | ⬜     |
| `dto/response/QuizResponse.java`         | ⬜     |
| `dto/response/QuizStudentResponse.java`  | ⬜     |
| `dto/response/AttemptResponse.java`      | ⬜     |
| `dto/response/SubmitResultResponse.java` | ⬜     |
| `controller/QuizController.java`         | ⬜     |
| `controller/AttemptController.java`      | ⬜     |
| `service/MockDataService.java`           | ⬜     |

### Phase 2 Files (Database)

| File                                 | Status |
| ------------------------------------ | ------ |
| `domain/Quiz.java`                   | ⬜     |
| `domain/Question.java`               | ⬜     |
| `domain/Option.java`                 | ⬜     |
| `domain/QuizAttempt.java`            | ⬜     |
| `domain/AttemptAnswer.java`          | ⬜     |
| `repository/QuizRepository.java`     | ⬜     |
| `repository/QuestionRepository.java` | ⬜     |
| `repository/AttemptRepository.java`  | ⬜     |
| `db/migration/V1-V7`                 | ⬜     |

### Phase 3 Files (Business Logic)

| File                                          | Status |
| --------------------------------------------- | ------ |
| `service/QuizService.java`                    | ⬜     |
| `service/QuestionService.java`                | ⬜     |
| `service/AttemptService.java`                 | ⬜     |
| `service/ScoringService.java`                 | ⬜     |
| `exception/QuizNotFoundException.java`        | ⬜     |
| `exception/MaxAttemptsExceededException.java` | ⬜     |

### Phase 4 Files (Security)

| File                                        | Status |
| ------------------------------------------- | ------ |
| `config/SecurityConfig.java`                | ⬜     |
| `security/JwtAuthFilter.java`               | ⬜     |
| `dto/response/QuestionTeacherResponse.java` | ⬜     |
| `dto/response/QuestionStudentResponse.java` | ⬜     |

---

## Timeline Summary

```
Week 1: Phase 1 - Mock APIs ready for frontend integration
Week 2: Phase 2 - Database integration complete
Week 3: Phase 3 - Business logic & scoring implemented
Week 4: Phase 4 - Security & authentication added
Week 5: Phase 5 - Testing & optimization complete
```

**Total Estimated Duration: 5 weeks**

---

## Key Security Reminders

⚠️ **NEVER expose correct answers to students:**

1. Use separate DTOs for Teacher vs Student views
2. `isCorrect` field only in teacher responses
3. Answers revealed only after quiz submission
4. Review endpoint requires submitted status
