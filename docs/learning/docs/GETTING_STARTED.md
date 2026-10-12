# Getting Started

## Prerequisites

Before running the Learning Service, ensure you have the following installed:

- **Java 21** or higher
- **Maven 3.8+**
- **PostgreSQL 14+** (or your preferred database)
- **Docker** (optional, for containerized deployment)

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/learning-service.git
cd learning-service
```

### 2. Configure Database

Create a PostgreSQL database:

```sql
CREATE DATABASE learning_db;
CREATE USER learning_user WITH ENCRYPTED PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE learning_db TO learning_user;
```

### 3. Configure Application

Update `src/main/resources/application.yaml`:

```yaml
spring:
  application:
    name: learning-service
  datasource:
    url: jdbc:postgresql://localhost:5432/learning_db
    username: ${DB_USERNAME:learning_user}
    password: ${DB_PASSWORD:your_password}
    driver-class-name: org.postgresql.Driver
  jpa:
    hibernate:
      ddl-auto: update
    show-sql: true
    properties:
      hibernate:
        dialect: org.hibernate.dialect.PostgreSQLDialect
        format_sql: true

server:
  port: 8089
  servlet:
    context-path: /learning

logging:
  level:
    com.memap.learningservice: DEBUG
    org.springframework: INFO
```

### 4. Set Environment Variables

```bash
# Windows PowerShell
$env:DB_USERNAME="learning_user"
$env:DB_PASSWORD="your_password"

# Linux/MacOS
export DB_USERNAME=learning_user
export DB_PASSWORD=your_password
```

### 5. Build the Application

```bash
# Using Maven Wrapper (recommended)
./mvnw clean install

# Or using Maven directly
mvn clean install
```

### 6. Run the Application

```bash
# Using Maven
./mvnw spring-boot:run

# Or run the JAR directly
java -jar target/learning-service-0.0.1-SNAPSHOT.jar
```

The service will start at: `http://localhost:8089/learning`

## Quick Verification

### Health Check

```bash
curl http://localhost:8089/learning/actuator/health
```

### API Test

```bash
# Get available quizzes (requires authentication)
curl -H "Authorization: Bearer {token}" \
     http://localhost:8089/learning/api/v1/quizzes/available
```

## Docker Deployment

### Build Docker Image

```dockerfile
# Dockerfile
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY target/learning-service-*.jar app.jar
EXPOSE 8089
ENTRYPOINT ["java", "-jar", "app.jar"]
```

```bash
docker build -t learning-service:latest .
```

### Run with Docker Compose

```yaml
# docker-compose.yml
version: '3.8'
services:
  learning-db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: learning_db
      POSTGRES_USER: learning_user
      POSTGRES_PASSWORD: your_password
    ports:
      - '5432:5432'
    volumes:
      - learning_data:/var/lib/postgresql/data

  learning-service:
    build: .
    ports:
      - '8089:8089'
    environment:
      - SPRING_DATASOURCE_URL=jdbc:postgresql://learning-db:5432/learning_db
      - DB_USERNAME=learning_user
      - DB_PASSWORD=your_password
    depends_on:
      - learning-db

volumes:
  learning_data:
```

```bash
docker-compose up -d
```

## Project Structure

```
learning-service/
├── src/
│   ├── main/
│   │   ├── java/com/memap/learningservice/
│   │   │   ├── LearningServiceApplication.java    # Main entry point
│   │   │   ├── controller/                         # REST Controllers
│   │   │   │   ├── QuizController.java
│   │   │   │   ├── QuestionController.java
│   │   │   │   └── AttemptController.java
│   │   │   ├── domain/                             # JPA Entities
│   │   │   │   ├── Quiz.java
│   │   │   │   ├── Question.java
│   │   │   │   ├── Option.java
│   │   │   │   ├── QuizAttempt.java
│   │   │   │   └── AttemptAnswer.java
│   │   │   ├── dto/                                # DTOs
│   │   │   │   ├── request/
│   │   │   │   │   ├── CreateQuizRequest.java
│   │   │   │   │   └── SubmitAnswerRequest.java
│   │   │   │   ├── response/
│   │   │   │   │   ├── QuizResponse.java
│   │   │   │   │   └── AttemptResultResponse.java
│   │   │   │   └── ApiResponse.java
│   │   │   ├── exception/                          # Exception Handling
│   │   │   │   ├── AppException.java
│   │   │   │   ├── ErrorCode.java
│   │   │   │   └── GlobalExceptionHandler.java
│   │   │   ├── repository/                         # Data Access
│   │   │   │   ├── QuizRepository.java
│   │   │   │   └── AttemptRepository.java
│   │   │   └── service/                            # Business Logic
│   │   │       ├── QuizService.java
│   │   │       ├── QuestionService.java
│   │   │       └── AttemptService.java
│   │   └── resources/
│   │       ├── application.yaml
│   │       └── db/migration/                       # Database migrations
│   └── test/
│       └── java/com/memap/learningservice/
│           └── LearningServiceApplicationTests.java
├── docs/                                           # Documentation
├── pom.xml                                         # Maven configuration
└── README.md
```

## Adding Dependencies

To add JPA and PostgreSQL support, update `pom.xml`:

```xml
<dependencies>
    <!-- Spring Data JPA -->
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-data-jpa</artifactId>
    </dependency>

    <!-- PostgreSQL Driver -->
    <dependency>
        <groupId>org.postgresql</groupId>
        <artifactId>postgresql</artifactId>
        <scope>runtime</scope>
    </dependency>

    <!-- Validation -->
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-validation</artifactId>
    </dependency>

    <!-- Flyway for migrations -->
    <dependency>
        <groupId>org.flywaydb</groupId>
        <artifactId>flyway-core</artifactId>
    </dependency>
</dependencies>
```

## Running Tests

```bash
# Run all tests
./mvnw test

# Run with coverage
./mvnw test jacoco:report
```

## Common Issues

### Port Already in Use

```bash
# Find process using port 8089
netstat -ano | findstr :8089
# Kill the process
taskkill /PID <PID> /F
```

### Database Connection Issues

1. Verify PostgreSQL is running
2. Check credentials in application.yaml
3. Ensure database exists
4. Check firewall settings

### Build Failures

```bash
# Clean and rebuild
./mvnw clean install -DskipTests
```

## Next Steps

1. Review [Architecture Documentation](./ARCHITECTURE.md)
2. Understand [Database Schema](./DATABASE.md)
3. Explore [API Documentation](./API.md)
4. Implement features following the project structure
