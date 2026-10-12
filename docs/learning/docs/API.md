# API Documentation

## Base URL

```
http://localhost:8089/learning
```

## Response Format

All API responses follow a standard format:

```json
{
  "code": 1000,
  "message": "Success",
  "result": {}
}
```

### Status Codes

| Code | Description            |
| ---- | ---------------------- |
| 1000 | Success                |
| 3001 | Unauthenticated        |
| 3002 | Access Denied          |
| 3003 | Validation Error       |
| 3501 | Quiz Not Found         |
| 3502 | Quiz Already Submitted |
| 3503 | Quiz Time Expired      |
| 3504 | Max Attempts Exceeded  |
| 3505 | Quiz Not Available     |
| 3506 | Quiz Not Yet Started   |
| 3507 | Quiz Already Ended     |
| 3508 | Attempt Not Submitted  |
| 9999 | Uncategorized Error    |

---

## Quiz Management APIs (Teacher)

### Create Quiz

Creates a new quiz (draft status).

**Endpoint:** `POST /api/v1/quizzes`

**Request Headers:**

```
Authorization: Bearer {token}
Content-Type: application/json
```

**Request Body:**

```json
{
  "title": "JavaScript Fundamentals",
  "description": "Test variables, functions, and control flow.",
  "roadmapId": "uuid-roadmap-id",
  "difficulty": "EASY",
  "timeLimitMins": 10,
  "passingScore": 70.0,
  "maxAttempts": 3,
  "startDate": "2024-01-15T08:00:00",
  "endDate": "2024-01-20T23:59:00",
  "visible": false
}
```

**Response:** `201 Created`

```json
{
  "code": 1000,
  "message": "Quiz created successfully",
  "result": {
    "id": "uuid-quiz-id",
    "title": "JavaScript Fundamentals",
    "status": "DRAFT",
    "visible": false,
    "createdAt": "2026-01-25T10:00:00"
  }
}
```

---

### Get Quiz by ID

Retrieves quiz details. **Teacher view includes correct answers, student view does not.**

**Endpoint:** `GET /api/v1/quizzes/{quizId}`

**Response (Teacher View):** `200 OK`

```json
{
  "code": 1000,
  "message": "Success",
  "result": {
    "id": "uuid-quiz-id",
    "title": "JavaScript Fundamentals",
    "description": "Test variables, functions, and control flow.",
    "teacherId": "teacher-123",
    "roadmap": {
      "id": "uuid-roadmap-id",
      "name": "Frontend with ReactJS",
      "icon": "fa-brands fa-react",
      "color": "text-blue-500"
    },
    "difficulty": "EASY",
    "timeLimitMins": 10,
    "passingScore": 70.0,
    "maxAttempts": 3,
    "visible": true,
    "startDate": "2024-01-15T08:00:00",
    "endDate": "2024-01-20T23:59:00",
    "status": "PUBLISHED",
    "questionCount": 20,
    "totalPoints": 100,
    "createdAt": "2026-01-25T10:00:00",
    "questions": [
      {
        "id": "uuid-question-1",
        "questionText": "What is the correct output of the following code?",
        "questionType": "MULTIPLE_CHOICE",
        "codeSnippet": "const arr = [1, 2, 3];\narr[10] = 11;\nconsole.log(arr.length);",
        "points": 10,
        "orderIndex": 1,
        "options": [
          { "id": "opt-1", "optionText": "3", "isCorrect": false },
          { "id": "opt-2", "optionText": "10", "isCorrect": false },
          { "id": "opt-3", "optionText": "11", "isCorrect": true },
          { "id": "opt-4", "optionText": "undefined", "isCorrect": false }
        ]
      }
    ]
  }
}
```

> ⚠️ **Note:** The `isCorrect` field is only included for teachers. Student responses will not contain this field.

---

### Update Quiz

Updates quiz details (only for DRAFT status).

**Endpoint:** `PUT /api/v1/quizzes/{quizId}`

**Request Body:**

```json
{
  "title": "Updated Quiz Title",
  "description": "Updated description",
  "timeLimitMins": 45,
  "passingScore": 75.0
}
```

**Response:** `200 OK`

---

### Delete Quiz

Deletes a quiz (only DRAFT or ARCHIVED status).

**Endpoint:** `DELETE /api/v1/quizzes/{quizId}`

**Response:** `204 No Content`

---

### Publish Quiz

Publishes a quiz to make it available for students.

**Endpoint:** `POST /api/v1/quizzes/{quizId}/publish`

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Quiz published successfully",
  "result": {
    "id": "uuid-quiz-id",
    "status": "PUBLISHED",
    "publishedAt": "2026-01-25T12:00:00"
  }
}
```

---

### Toggle Quiz Visibility

Toggles quiz visibility to show/hide from students.

**Endpoint:** `PUT /api/v1/quizzes/{quizId}/visibility`

**Request Body:**

```json
{
  "visible": true
}
```

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Quiz visibility updated",
  "result": {
    "id": "uuid-quiz-id",
    "visible": true
  }
}
```

---

### Archive Quiz

Archives a quiz (no longer available for new attempts).

**Endpoint:** `POST /api/v1/quizzes/{quizId}/archive`

**Response:** `200 OK`

---

## Roadmap APIs

### Get All Roadmaps

Retrieves all available learning roadmaps.

**Endpoint:** `GET /api/v1/roadmaps`

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Success",
  "result": [
    {
      "id": "uuid-roadmap-1",
      "name": "Frontend with ReactJS",
      "icon": "fa-brands fa-react",
      "color": "text-blue-500",
      "bgColor": "bg-blue-50",
      "quizCount": 15
    },
    {
      "id": "uuid-roadmap-2",
      "name": "Java Backend Developer",
      "icon": "fa-brands fa-java",
      "color": "text-orange-500",
      "bgColor": "bg-orange-50",
      "quizCount": 12
    },
    {
      "id": "uuid-roadmap-3",
      "name": "Learn C#",
      "icon": "fa-solid fa-code",
      "color": "text-purple-500",
      "bgColor": "bg-purple-50",
      "quizCount": 8
    }
  ]
}
```

---

### Get Teacher's Quizzes

Retrieves all quizzes created by the authenticated teacher.

**Endpoint:** `GET /api/v1/quizzes/my-quizzes`

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| roadmap | string | Filter by roadmap name |
| visible | boolean | Filter by visibility (true/false) |
| status | string | Filter by status (DRAFT, PUBLISHED, ARCHIVED) |
| search | string | Search by quiz title |
| page | int | Page number (default: 0) |
| size | int | Page size (default: 10) |

**Response:** `200 OK`

```json
{
    "code": 1000,
    "message": "Success",
    "result": {
        "content": [...],
        "totalElements": 25,
        "totalPages": 3,
        "currentPage": 0
    }
}
```

---

## Question Management APIs

### Add Question to Quiz

Adds a new question to a quiz.

**Endpoint:** `POST /api/v1/quizzes/{quizId}/questions`

**Request Body (Multiple Choice):**

```json
{
  "questionText": "What is the output of console.log(typeof [])?",
  "questionType": "MULTIPLE_CHOICE",
  "points": 10,
  "codeSnippet": null,
  "options": [
    { "optionText": "object", "isCorrect": true },
    { "optionText": "array", "isCorrect": false },
    { "optionText": "undefined", "isCorrect": false },
    { "optionText": "string", "isCorrect": false }
  ]
}
```

**Request Body (True/False):**

```json
{
  "questionText": "HTML stands for Hyper Text Markup Language.",
  "questionType": "TRUE_FALSE",
  "points": 5,
  "correctAnswer": true
}
```

**Request Body (Short Answer):**

```json
{
  "questionText": "What keyword is used to declare a constant in JavaScript?",
  "questionType": "SHORT_ANSWER",
  "points": 10,
  "correctAnswer": "const"
}
```

**Response:** `201 Created`

---

### Update Question

Updates an existing question.

**Endpoint:** `PUT /api/v1/quizzes/{quizId}/questions/{questionId}`

**Response:** `200 OK`

---

### Delete Question

Removes a question from a quiz.

**Endpoint:** `DELETE /api/v1/quizzes/{quizId}/questions/{questionId}`

**Response:** `204 No Content`

---

### Duplicate Question

Duplicates an existing question in the same quiz.

**Endpoint:** `POST /api/v1/quizzes/{quizId}/questions/{questionId}/duplicate`

**Response:** `201 Created`

```json
{
  "code": 1000,
  "message": "Question duplicated successfully",
  "result": {
    "id": "uuid-new-question-id",
    "questionText": "What is the output of console.log(typeof [])? (Copy)",
    "orderIndex": 3
  }
}
```

---

### Reorder Questions

Changes the order of questions in a quiz.

**Endpoint:** `PUT /api/v1/quizzes/{quizId}/questions/reorder`

**Request Body:**

```json
{
  "questionOrders": [
    { "questionId": "uuid-q1", "orderIndex": 1 },
    { "questionId": "uuid-q2", "orderIndex": 2 },
    { "questionId": "uuid-q3", "orderIndex": 3 }
  ]
}
```

**Response:** `200 OK`

---

## Quiz Taking APIs (Student)

### Get Available Quizzes

Retrieves published quizzes available for the student, grouped by roadmap.

**Endpoint:** `GET /api/v1/quizzes/available`

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| roadmap | string | Filter by roadmap name |
| status | string | Filter: 'all', 'completed', 'todo' |
| search | string | Search by quiz title |
| page | int | Page number |
| size | int | Page size |

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Success",
  "result": {
    "content": [
      {
        "id": "uuid-quiz-id",
        "title": "JavaScript Fundamentals",
        "description": "Variables, Hoisting, and Scope chain.",
        "roadmap": {
          "name": "Frontend with ReactJS",
          "icon": "fa-brands fa-react",
          "color": "text-blue-500",
          "bgColor": "bg-blue-50"
        },
        "difficulty": "EASY",
        "timeLimitMins": 15,
        "questionCount": 20,
        "passingScore": 70,
        "maxAttempts": 3,
        "attemptsTaken": 1,
        "bestScore": 85.0,
        "lastAttemptDate": "2023-10-10",
        "passed": true,
        "status": "COMPLETED"
      },
      {
        "id": "uuid-quiz-id-2",
        "title": "React Hooks Deep Dive",
        "description": "Advanced usage of useEffect and useMemo.",
        "roadmap": {
          "name": "Frontend with ReactJS",
          "icon": "fa-brands fa-react",
          "color": "text-blue-500",
          "bgColor": "bg-blue-50"
        },
        "difficulty": "HARD",
        "timeLimitMins": 45,
        "questionCount": 15,
        "passingScore": 80,
        "maxAttempts": 1,
        "attemptsTaken": 0,
        "bestScore": null,
        "passed": null,
        "status": "NEW"
      }
    ]
  }
}
```

---

### Get Student Progress

Retrieves student's overall learning progress and stats.

**Endpoint:** `GET /api/v1/students/me/progress`

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Success",
  "result": {
    "studentId": "student-123",
    "studentName": "Alex Student",
    "level": 5,
    "totalXp": 1200,
    "dayStreak": 5,
    "quizzesCompleted": 12,
    "totalQuizzes": 40,
    "averageScore": 85.0,
    "lastActivityDate": "2026-01-25"
  }
}
```

---

### Start Quiz Attempt

Starts a new quiz attempt. Returns all questions **without correct answers**.

**Endpoint:** `POST /api/v1/quizzes/{quizId}/attempts`

**Response:** `201 Created`

```json
{
  "code": 1000,
  "message": "Quiz attempt started",
  "result": {
    "attemptId": "uuid-attempt-id",
    "quizId": "uuid-quiz-id",
    "quizTitle": "JavaScript Fundamentals",
    "attemptNumber": 1,
    "maxAttempts": 3,
    "startedAt": "2026-01-25T14:00:00",
    "expiresAt": "2026-01-25T14:15:00",
    "timeLimitMins": 15,
    "totalQuestions": 5,
    "questions": [
      {
        "id": "uuid-question-1",
        "questionText": "What is the correct output of the following code?",
        "questionType": "MULTIPLE_CHOICE",
        "codeSnippet": "const arr = [1, 2, 3];\narr[10] = 11;\nconsole.log(arr.length);",
        "points": 10,
        "orderIndex": 1,
        "options": [
          { "id": "opt-1", "optionText": "3" },
          { "id": "opt-2", "optionText": "10" },
          { "id": "opt-3", "optionText": "11" },
          { "id": "opt-4", "optionText": "undefined" }
        ]
      },
      {
        "id": "uuid-question-2",
        "questionText": "Is JavaScript case-sensitive?",
        "questionType": "TRUE_FALSE",
        "codeSnippet": null,
        "points": 5,
        "orderIndex": 2,
        "options": [
          { "id": "opt-5", "optionText": "Yes" },
          { "id": "opt-6", "optionText": "No" }
        ]
      }
    ]
  }
}
```

> ⚠️ **Security Note:** Options do NOT include `isCorrect` field. Answers are validated server-side only.

---

### Save Answer

Saves an answer for a question (auto-save). **Does not validate or reveal correct answer.**

**Endpoint:** `PUT /api/v1/attempts/{attemptId}/answers/{questionId}`

**Request Body:**

```json
{
  "selectedOptionId": "uuid-option-id",
  "flagged": false
}
```

OR for text-based questions:

```json
{
  "textAnswer": "The answer is...",
  "flagged": true
}
```

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Answer saved",
  "result": {
    "questionId": "uuid-question-id",
    "savedAt": "2026-01-25T14:05:30",
    "flagged": false
  }
}
```

> ⚠️ **Note:** This endpoint only saves the answer. It does NOT return whether the answer is correct.

---

### Toggle Flag Question

Flags or unflags a question for later review.

**Endpoint:** `PUT /api/v1/attempts/{attemptId}/questions/{questionId}/flag`

**Request Body:**

```json
{
  "flagged": true
}
```

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Question flagged for review",
  "result": {
    "questionId": "uuid-question-id",
    "flagged": true
  }
}
```

---

### Retake Quiz

Starts a new attempt for a quiz the student has previously taken (if attempts remaining).

**Endpoint:** `POST /api/v1/quizzes/{quizId}/retake`

**Response:** `201 Created`

```json
{
  "code": 1000,
  "message": "Retake started",
  "result": {
    "attemptId": "uuid-new-attempt-id",
    "attemptNumber": 2,
    "maxAttempts": 3,
    "previousBestScore": 75.0,
    "startedAt": "2026-01-25T15:00:00",
    "expiresAt": "2026-01-25T15:15:00"
  }
}
```

**Error Response (Max Attempts Exceeded):** `400 Bad Request`

```json
{
  "code": 3504,
  "message": "Maximum attempts exceeded. You have used 3/3 attempts.",
  "result": null
}
```

---

### Submit Quiz

Submits the quiz attempt for grading. **Correct answers are revealed only after submission.**

**Endpoint:** `POST /api/v1/attempts/{attemptId}/submit`

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Quiz submitted successfully",
  "result": {
    "attemptId": "uuid-attempt-id",
    "score": 80.0,
    "percentage": 80.0,
    "passed": true,
    "passingScore": 70.0,
    "timeTaken": 900,
    "correctAnswers": 8,
    "totalQuestions": 10,
    "totalPoints": 80,
    "maxPoints": 100,
    "feedback": [
      {
        "questionId": "uuid-q1",
        "questionText": "What is the correct output of the following code?",
        "yourAnswer": "opt-3",
        "correctAnswer": "opt-3",
        "isCorrect": true,
        "pointsEarned": 10,
        "explanation": "The array length becomes 11 because setting arr[10] creates empty slots from index 3 to 9."
      },
      {
        "questionId": "uuid-q2",
        "questionText": "Is JavaScript case-sensitive?",
        "yourAnswer": "opt-6",
        "correctAnswer": "opt-5",
        "isCorrect": false,
        "pointsEarned": 0,
        "explanation": "Yes, JavaScript is case-sensitive. 'myVar' and 'myvar' are different variables."
      }
    ]
  }
}
```

> ✅ **Note:** Correct answers and explanations are only revealed after the quiz is submitted.

---

### Get Attempt History

Retrieves the student's attempt history for a quiz.

**Endpoint:** `GET /api/v1/quizzes/{quizId}/my-attempts`

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Success",
  "result": [
    {
      "attemptId": "uuid-attempt-1",
      "attemptNumber": 1,
      "score": 60.0,
      "passed": false,
      "submittedAt": "2026-01-24T10:00:00"
    },
    {
      "attemptId": "uuid-attempt-2",
      "attemptNumber": 2,
      "score": 80.0,
      "passed": true,
      "submittedAt": "2026-01-25T14:30:00"
    }
  ]
}
```

---

### Review Completed Attempt

Retrieves detailed results for a completed attempt, including correct answers and explanations. **Only available after quiz submission.**

**Endpoint:** `GET /api/v1/attempts/{attemptId}/review`

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Success",
  "result": {
    "attemptId": "uuid-attempt-id",
    "quizTitle": "JavaScript Fundamentals",
    "score": 80.0,
    "percentage": 80.0,
    "passed": true,
    "submittedAt": "2026-01-25T14:30:00",
    "timeTaken": 900,
    "questions": [
      {
        "questionId": "uuid-q1",
        "questionText": "What is the correct output of the following code?",
        "questionType": "MULTIPLE_CHOICE",
        "codeSnippet": "const arr = [1, 2, 3];\narr[10] = 11;\nconsole.log(arr.length);",
        "points": 10,
        "options": [
          { "id": "opt-1", "optionText": "3", "isCorrect": false },
          { "id": "opt-2", "optionText": "10", "isCorrect": false },
          { "id": "opt-3", "optionText": "11", "isCorrect": true },
          { "id": "opt-4", "optionText": "undefined", "isCorrect": false }
        ],
        "yourAnswer": "opt-3",
        "isCorrect": true,
        "pointsEarned": 10,
        "explanation": "The array length becomes 11 because setting arr[10] creates empty slots."
      },
      {
        "questionId": "uuid-q2",
        "questionText": "Is JavaScript case-sensitive?",
        "questionType": "TRUE_FALSE",
        "codeSnippet": null,
        "points": 5,
        "options": [
          { "id": "opt-5", "optionText": "Yes", "isCorrect": true },
          { "id": "opt-6", "optionText": "No", "isCorrect": false }
        ],
        "yourAnswer": "opt-6",
        "isCorrect": false,
        "pointsEarned": 0,
        "explanation": "JavaScript is case-sensitive. 'myVar' and 'myvar' are different."
      }
    ]
  }
}
```

**Error Response (Attempt Not Submitted):** `400 Bad Request`

```json
{
  "code": 3508,
  "message": "Cannot review an attempt that has not been submitted yet",
  "result": null
}
```

> ✅ **Note:** The `isCorrect` field for options is only available in the review endpoint after the quiz has been submitted.

---

## Analytics APIs (Teacher)

### Get Quiz Statistics

Retrieves statistics for a quiz.

**Endpoint:** `GET /api/v1/quizzes/{quizId}/statistics`

**Response:** `200 OK`

```json
{
  "code": 1000,
  "message": "Success",
  "result": {
    "quizId": "uuid-quiz-id",
    "totalAttempts": 150,
    "uniqueStudents": 100,
    "averageScore": 72.5,
    "passRate": 68.0,
    "averageTimeSeconds": 1200,
    "scoreDistribution": {
      "0-20": 5,
      "21-40": 10,
      "41-60": 25,
      "61-80": 40,
      "81-100": 20
    },
    "questionAnalysis": [
      {
        "questionId": "uuid-q1",
        "questionText": "What is...",
        "correctRate": 85.0,
        "averageTimeSeconds": 45
      }
    ]
  }
}
```

---

### Get Student Results

Retrieves all student results for a quiz.

**Endpoint:** `GET /api/v1/quizzes/{quizId}/results`

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| passed | boolean | Filter by pass/fail |
| page | int | Page number |
| size | int | Page size |

**Response:** `200 OK`

---

## Error Responses

### Validation Error

```json
{
  "code": 3003,
  "message": "Argument not valid",
  "result": {
    "errors": [
      { "field": "title", "message": "Title is required" },
      { "field": "passingScore", "message": "Must be between 0 and 100" }
    ]
  }
}
```

### Quiz Not Found

```json
{
  "code": 3501,
  "message": "Quiz not found",
  "result": null
}
```

### Quiz Time Expired

```json
{
  "code": 3503,
  "message": "Quiz time has expired",
  "result": null
}
```
