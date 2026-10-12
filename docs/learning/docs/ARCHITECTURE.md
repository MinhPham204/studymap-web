# Architecture Documentation

## System Architecture

The Learning Service follows a layered architecture pattern with clear separation of concerns.

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Applications                       │
│                    (Web App, Mobile App, etc.)                  │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                        API Gateway                               │
│                   (Authentication/Routing)                       │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                      LEARNING SERVICE                            │
│                    Port: 8089 | Path: /learning                  │
├─────────────────────────────────────────────────────────────────┤
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    Controller Layer                        │  │
│  │  • QuizController      • QuestionController               │  │
│  │  • AttemptController   • ResultController                 │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                   │
│                              ▼                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                     Service Layer                          │  │
│  │  • QuizService         • QuestionService                  │  │
│  │  • AttemptService      • ResultService                    │  │
│  │  • ValidationService   • NotificationService              │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                   │
│                              ▼                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                   Repository Layer                         │  │
│  │  • QuizRepository      • QuestionRepository               │  │
│  │  • AttemptRepository   • AnswerRepository                 │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Database                                 │
│                       (PostgreSQL)                               │
└─────────────────────────────────────────────────────────────────┘
```

## Layer Description

### 1. Controller Layer

Handles HTTP requests and responses. Responsible for:

- Request validation
- Request/Response mapping
- HTTP status codes
- API versioning

### 2. Service Layer

Contains business logic. Responsible for:

- Quiz creation and validation
- Scoring algorithms
- Time management for quiz attempts
- Progress calculation
- Business rules enforcement

### 3. Repository Layer

Data access layer using Spring Data JPA. Responsible for:

- CRUD operations
- Custom queries
- Transaction management

## Design Patterns

### 1. DTO Pattern

Data Transfer Objects are used to transfer data between layers:

- **Request DTOs**: Validate incoming data
- **Response DTOs**: Shape outgoing data
- **ApiResponse<T>**: Standardized response wrapper

```java
public class ApiResponse<T> {
    int code = 1000;      // Success code
    String message;        // Response message
    T result;             // Payload
}
```

### 2. Builder Pattern

Used for constructing complex objects (via Lombok `@Builder`):

- Quiz creation with multiple questions
- Response objects

### 3. Repository Pattern

Spring Data JPA repositories provide abstraction over data access.

## Error Handling

Centralized error handling using `@ControllerAdvice`:

| Error Code Range | Category                       |
| ---------------- | ------------------------------ |
| 3001-3099        | Authentication & Authorization |
| 3101-3199        | Course related errors          |
| 3201-3299        | Lesson related errors          |
| 3301-3399        | Enrollment related errors      |
| 3401-3499        | Progress related errors        |
| 3501-3599        | Quiz/Assessment related errors |
| 3601-3699        | Certificate related errors     |
| 9999             | Uncategorized errors           |

## Integration Points

### External Services

| Service              | Purpose                             | Protocol      |
| -------------------- | ----------------------------------- | ------------- |
| User Service         | User authentication & authorization | REST/gRPC     |
| Notification Service | Send quiz reminders & results       | Message Queue |
| Analytics Service    | Track learning metrics              | Event Stream  |

### Events Published

- `QuizCreated`
- `QuizPublished`
- `QuizAttemptStarted`
- `QuizAttemptCompleted`
- `QuizPassed`
- `QuizFailed`

## Security Considerations

1. **Authentication**: JWT token validation via API Gateway
2. **Authorization**: Role-based access control (TEACHER, STUDENT)
3. **Data Validation**: Input validation at controller level
4. **Rate Limiting**: Prevent abuse of quiz submissions
5. **Attempt Validation**: Enforce max attempts per student per quiz

## User Flows

### Teacher Flow: Create Quiz

```
1. Open Teacher Dashboard
2. Click "Create Quiz" button
3. Fill quiz metadata (title, roadmap, description)
4. Set configurations (time limit, max attempts, passing score)
5. Set schedule (start/end dates) - optional
6. Save as Draft
7. Open Quiz Editor
8. Add questions (multiple choice/true-false/short answer)
9. Set points per question
10. Add media if needed
11. Save & Exit
12. Toggle visibility to publish
```

### Student Flow: Take Quiz

```
1. Open Student Dashboard
2. View progress stats (completed, avg score, streak)
3. Browse quizzes by roadmap
4. Filter by status (All/Completed/To Do)
5. Click "Start Quiz" on new quiz
6. Answer questions with timer running
7. Navigate using question palette
8. Flag questions for review
9. Submit quiz
10. View instant results (score, pass/fail)
11. Review answers with explanations
12. Retake if attempts remaining
```

## Scalability

The service is designed to be stateless and horizontally scalable:

- No session state stored locally
- Database connection pooling
- Caching layer for frequently accessed quizzes
