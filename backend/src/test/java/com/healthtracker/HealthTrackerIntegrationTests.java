package com.healthtracker;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.healthtracker.config.AppProperties;
import com.healthtracker.entity.PasswordResetToken;
import com.healthtracker.repository.PasswordResetTokenRepository;
import com.healthtracker.service.PasswordResetEmailService;
import com.healthtracker.service.PasswordResetService;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(HealthTrackerIntegrationTests.RecordingEmailConfig.class)
@Transactional
class HealthTrackerIntegrationTests {

    @TestConfiguration
    static class RecordingEmailConfig {
        @Bean
        @Primary
        RecordingPasswordResetEmailService recordingPasswordResetEmailService(
                ObjectProvider<JavaMailSender> mailSenderProvider,
                @Value("${spring.mail.host:}") String mailHost,
                AppProperties appProperties
        ) {
            return new RecordingPasswordResetEmailService(mailSenderProvider, mailHost, appProperties);
        }
    }

    static class RecordingPasswordResetEmailService extends PasswordResetEmailService {
        record SentEmail(String toEmail, String firstName, String resetUrl, int expirationMinutes) {
        }

        private final List<SentEmail> sentEmails = new ArrayList<>();

        RecordingPasswordResetEmailService(
                ObjectProvider<JavaMailSender> mailSenderProvider,
                String mailHost,
                AppProperties appProperties
        ) {
            super(mailSenderProvider, mailHost, appProperties);
        }

        @Override
        public void sendPasswordResetEmail(
                String toEmail,
                String firstName,
                String resetUrl,
                int expirationMinutes
        ) {
            sentEmails.add(new SentEmail(toEmail, firstName, resetUrl, expirationMinutes));
            super.sendPasswordResetEmail(toEmail, firstName, resetUrl, expirationMinutes);
        }

        List<SentEmail> getSentEmails() {
            return sentEmails;
        }

        void clear() {
            sentEmails.clear();
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PasswordResetTokenRepository passwordResetTokenRepository;

    @Autowired
    private RecordingPasswordResetEmailService recordingEmailService;

    @BeforeEach
    void clearRecordedEmails() {
        recordingEmailService.clear();
    }

    private Cookie registerUser(String email, String password) throws Exception {
        Map<String, Object> body = Map.of(
                "firstName", "Jane",
                "lastName", "Doe",
                "email", email,
                "password", password,
                "dateOfBirth", "1990-04-12",
                "bloodTypeId", 1
        );

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(cookie().exists("ht_token"))
                .andExpect(jsonPath("$.email").value(email.toLowerCase()))
                .andExpect(jsonPath("$.bloodType.type").value("A+"))
                .andReturn();

        return result.getResponse().getCookie("ht_token");
    }

    @Test
    void bloodTypesAreSeededAndPubliclyAccessible() throws Exception {
        mockMvc.perform(get("/api/blood-types"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(8)))
                .andExpect(jsonPath("$[0].type").value("A+"));
    }

    @Test
    void authLifecycleRegistrationLoginProfileAndPasswordChange() throws Exception {
        // Unauthenticated /me returns 401 JSON
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        Cookie cookie = registerUser("AuthUser@Example.com", "SecretPass123");

        // Duplicate registration returns 409 Conflict
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Dup",
                                "lastName", "User",
                                "email", "authuser@example.com",
                                "password", "SecretPass123"
                        ))))
                .andExpect(status().isConflict());

        // /me succeeds with cookie
        mockMvc.perform(get("/api/auth/me").cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Jane"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // Wrong password returns 401
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "authuser@example.com",
                                "password", "WrongPassword1"
                        ))))
                .andExpect(status().isUnauthorized());

        // Valid login succeeds
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "authuser@example.com",
                                "password", "SecretPass123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("ht_token"));

        // Update profile
        mockMvc.perform(put("/api/users/me")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Janet",
                                "lastName", "Smith",
                                "email", "authuser@example.com",
                                "dateOfBirth", "1990-04-12",
                                "bloodTypeId", 7
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Janet"))
                .andExpect(jsonPath("$.bloodType.type").value("O+"));

        // Change password (wrong current fails, right succeeds)
        mockMvc.perform(put("/api/users/me/password")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "NotRight123",
                                "newPassword", "NewSecretPass456"
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/users/me/password")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "SecretPass123",
                                "newPassword", "NewSecretPass456"
                        ))))
                .andExpect(status().isNoContent());

        // Login with new password
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "authuser@example.com",
                                "password", "NewSecretPass456"
                        ))))
                .andExpect(status().isOk());

        // Logout clears cookie
        mockMvc.perform(post("/api/auth/logout").cookie(cookie))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("ht_token", 0));
    }

    @Test
    void bpReadingsCrudAveragesAndCrossUserIsolation() throws Exception {
        Cookie userA = registerUser("bp-a@example.com", "Password123!");
        Cookie userB = registerUser("bp-b@example.com", "Password123!");

        // Validation error on out-of-range values
        mockMvc.perform(post("/api/bp-readings")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-03-10T08:30:00",
                                "systolic", 10,
                                "diastolic", 80,
                                "heartRate", 70
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.systolic").exists());

        // Create two readings in March 2026 and one in 2025
        MvcResult r1 = mockMvc.perform(post("/api/bp-readings")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-03-10T08:30:00",
                                "systolic", 120,
                                "diastolic", 80,
                                "heartRate", 70,
                                "notes", "Morning"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.notes").value("Morning"))
                .andReturn();

        Long readingId = objectMapper.readTree(r1.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/bp-readings")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-03-12T19:15:00",
                                "systolic", 130,
                                "diastolic", 86,
                                "heartRate", 74
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/bp-readings")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2025-11-05T07:00:00",
                                "systolic", 118,
                                "diastolic", 76,
                                "heartRate", 66
                        ))))
                .andExpect(status().isCreated());

        // Years list descending
        mockMvc.perform(get("/api/bp-readings/years").cookie(userA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", contains(2026, 2025)));

        // Year-filtered list returns 2 readings for 2026
        mockMvc.perform(get("/api/bp-readings").param("year", "2026").cookie(userA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        // Monthly averages: 12 items, Jan=null, Mar=(125,83,72,count=2)
        mockMvc.perform(get("/api/bp-readings/averages").param("year", "2026").cookie(userA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(12)))
                .andExpect(jsonPath("$[0].month").value(1))
                .andExpect(jsonPath("$[0].avgSystolic").value(nullValue()))
                .andExpect(jsonPath("$[0].count").value(0))
                .andExpect(jsonPath("$[2].month").value(3))
                .andExpect(jsonPath("$[2].avgSystolic").value(125))
                .andExpect(jsonPath("$[2].avgDiastolic").value(83))
                .andExpect(jsonPath("$[2].avgHeartRate").value(72))
                .andExpect(jsonPath("$[2].count").value(2));

        // Cross-user isolation: User B sees empty list and gets 404 trying to edit/delete User A's reading
        mockMvc.perform(get("/api/bp-readings").cookie(userB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(put("/api/bp-readings/" + readingId)
                        .cookie(userB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-03-10T08:30:00",
                                "systolic", 115,
                                "diastolic", 75,
                                "heartRate", 68
                        ))))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/bp-readings/" + readingId).cookie(userB))
                .andExpect(status().isNotFound());

        // User A updates and deletes own reading
        mockMvc.perform(put("/api/bp-readings/" + readingId)
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-03-10T09:00:00",
                                "systolic", 116,
                                "diastolic", 76,
                                "heartRate", 65,
                                "notes", "Updated"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.systolic").value(116))
                .andExpect(jsonPath("$.notes").value("Updated"));

        mockMvc.perform(delete("/api/bp-readings/" + readingId).cookie(userA))
                .andExpect(status().isNoContent());
    }

    @Test
    void glucoseReadingsCrudYearFilterAveragesAndIsolation() throws Exception {
        Cookie userA = registerUser("gluc-a@example.com", "Password123!");
        Cookie userB = registerUser("gluc-b@example.com", "Password123!");

        MvcResult r1 = mockMvc.perform(post("/api/glucose-readings")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-06-15T07:30:00",
                                "glucoseLevel", 96,
                                "beforeMeal", true,
                                "tooMuchFood", false,
                                "notEnoughFood", false,
                                "notes", "Fasting"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.glucoseLevel").value(96))
                .andExpect(jsonPath("$.beforeMeal").value(true))
                .andReturn();

        JsonNode createdNode = objectMapper.readTree(r1.getResponse().getContentAsString());
        Long readingId = createdNode.get("id").asLong();

        mockMvc.perform(post("/api/glucose-readings")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-06-16T13:00:00",
                                "glucoseLevel", 134,
                                "beforeMeal", false,
                                "tooMuchFood", true,
                                "notEnoughFood", false
                        ))))
                .andExpect(status().isCreated());

        // Years & averages
        mockMvc.perform(get("/api/glucose-readings/years").cookie(userA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", contains(2026)));

        mockMvc.perform(get("/api/glucose-readings/averages").param("year", "2026").cookie(userA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(12)))
                .andExpect(jsonPath("$[0].avgGlucose").value(nullValue()))
                .andExpect(jsonPath("$[5].month").value(6))
                .andExpect(jsonPath("$[5].avgGlucose").value(115))
                .andExpect(jsonPath("$[5].count").value(2));

        // Isolation
        mockMvc.perform(delete("/api/glucose-readings/" + readingId).cookie(userB))
                .andExpect(status().isNotFound());

        // Update & delete by owner
        mockMvc.perform(put("/api/glucose-readings/" + readingId)
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-06-15T07:45:00",
                                "glucoseLevel", 100,
                                "beforeMeal", true,
                                "tooMuchFood", false,
                                "notEnoughFood", true,
                                "notes", "Edited"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.glucoseLevel").value(100))
                .andExpect(jsonPath("$.notEnoughFood").value(true));

        mockMvc.perform(delete("/api/glucose-readings/" + readingId).cookie(userA))
                .andExpect(status().isNoContent());
    }

    @Test
    void bpReadingsBulkImportHandlesValidDuplicatesInvalidIsolationAndEmptyList() throws Exception {
        Cookie userA = registerUser("bp-import-a@example.com", "Password123!");
        Cookie userB = registerUser("bp-import-b@example.com", "Password123!");

        // Unauthenticated returns 401
        mockMvc.perform(post("/api/bp-readings/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readings", List.of(Map.of(
                                        "readingAt", "2026-04-01T08:00:00",
                                        "systolic", 120,
                                        "diastolic", 80,
                                        "heartRate", 70
                                ))
                        ))))
                .andExpect(status().isUnauthorized());

        // Empty readings list returns 400 Bad Request
        mockMvc.perform(post("/api/bp-readings/import")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("readings", List.of()))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.readings").exists());

        // Seed an existing BP reading in DB for userA
        mockMvc.perform(post("/api/bp-readings")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-04-01T08:00:00",
                                "systolic", 120,
                                "diastolic", 80,
                                "heartRate", 70,
                                "notes", "Existing"
                        ))))
                .andExpect(status().isCreated());

        // Build batch with:
        // row 0: valid new reading
        // row 1: duplicate of existing DB reading (even with different notes, key matches)
        // row 2: duplicate of row 0 within the same batch
        // row 3: invalid (out-of-range systolic)
        // row 4: invalid (missing readingAt)
        // row 5: null row
        // row 6: valid new reading
        List<Map<String, Object>> batch = new ArrayList<>();
        batch.add(Map.of(
                "readingAt", "2026-04-02T09:15:00",
                "systolic", 125,
                "diastolic", 82,
                "heartRate", 72,
                "notes", "  CSV Row 1  "
        ));
        batch.add(Map.of(
                "readingAt", "2026-04-01T08:00:00",
                "systolic", 120,
                "diastolic", 80,
                "heartRate", 70,
                "notes", "Dup of DB"
        ));
        batch.add(Map.of(
                "readingAt", "2026-04-02T09:15:00",
                "systolic", 125,
                "diastolic", 82,
                "heartRate", 72,
                "notes", "Dup within batch"
        ));
        batch.add(Map.of(
                "readingAt", "2026-04-03T10:00:00",
                "systolic", 350,
                "diastolic", 80,
                "heartRate", 70
        ));
        Map<String, Object> missingDateRow = new LinkedHashMap<>();
        missingDateRow.put("readingAt", null);
        missingDateRow.put("systolic", 118);
        missingDateRow.put("diastolic", 78);
        missingDateRow.put("heartRate", 68);
        batch.add(missingDateRow);
        batch.add(null);
        batch.add(Map.of(
                "readingAt", "2026-04-04T18:30:00",
                "systolic", 118,
                "diastolic", 76,
                "heartRate", 66
        ));

        mockMvc.perform(post("/api/bp-readings/import")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("readings", batch))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importedCount").value(2))
                .andExpect(jsonPath("$.duplicateCount").value(2))
                .andExpect(jsonPath("$.invalidCount").value(3))
                .andExpect(jsonPath("$.errors", hasSize(3)))
                .andExpect(jsonPath("$.errors[0].rowIndex").value(3))
                .andExpect(jsonPath("$.errors[1].rowIndex").value(4))
                .andExpect(jsonPath("$.errors[2].rowIndex").value(5))
                .andExpect(jsonPath("$.errors[2].message").value("Row is empty"));

        // User A now has 3 readings total (1 seeded + 2 imported), sorted desc by readingAt
        mockMvc.perform(get("/api/bp-readings").cookie(userA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].systolic").value(118))
                .andExpect(jsonPath("$[1].systolic").value(125))
                .andExpect(jsonPath("$[1].notes").value("CSV Row 1"))
                .andExpect(jsonPath("$[2].systolic").value(120));

        // User B does NOT see User A's imported readings
        mockMvc.perform(get("/api/bp-readings").cookie(userB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void glucoseReadingsBulkImportHandlesValidDuplicatesInvalidIsolationAndEmptyList() throws Exception {
        Cookie userA = registerUser("gluc-import-a@example.com", "Password123!");
        Cookie userB = registerUser("gluc-import-b@example.com", "Password123!");

        // Empty readings list returns 400 Bad Request
        mockMvc.perform(post("/api/glucose-readings/import")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("readings", List.of()))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.readings").exists());

        // Seed an existing glucose reading in DB for userA
        mockMvc.perform(post("/api/glucose-readings")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "readingAt", "2026-05-01T07:30:00",
                                "glucoseLevel", 95,
                                "beforeMeal", true,
                                "tooMuchFood", false,
                                "notEnoughFood", false,
                                "notes", "Existing"
                        ))))
                .andExpect(status().isCreated());

        // Build batch with:
        // row 0: valid new reading (null booleans default to false)
        // row 1: duplicate of existing DB reading
        // row 2: duplicate of row 0 within the same batch (explicit false booleans match defaulted false)
        // row 3: invalid (out-of-range glucoseLevel)
        // row 4: invalid (missing readingAt)
        // row 5: valid new reading with meal flags
        List<Map<String, Object>> batch = new ArrayList<>();
        Map<String, Object> validNullBools = new LinkedHashMap<>();
        validNullBools.put("readingAt", "2026-05-02T08:00:00");
        validNullBools.put("glucoseLevel", 108);
        validNullBools.put("beforeMeal", null);
        validNullBools.put("tooMuchFood", null);
        validNullBools.put("notEnoughFood", null);
        validNullBools.put("notes", "  Morning check  ");
        batch.add(validNullBools);

        batch.add(Map.of(
                "readingAt", "2026-05-01T07:30:00",
                "glucoseLevel", 95,
                "beforeMeal", true,
                "tooMuchFood", false,
                "notEnoughFood", false
        ));
        batch.add(Map.of(
                "readingAt", "2026-05-02T08:00:00",
                "glucoseLevel", 108,
                "beforeMeal", false,
                "tooMuchFood", false,
                "notEnoughFood", false
        ));
        batch.add(Map.of(
                "readingAt", "2026-05-03T12:00:00",
                "glucoseLevel", 1200,
                "beforeMeal", false
        ));
        Map<String, Object> missingDateRow = new LinkedHashMap<>();
        missingDateRow.put("readingAt", null);
        missingDateRow.put("glucoseLevel", 110);
        batch.add(missingDateRow);

        batch.add(Map.of(
                "readingAt", "2026-05-04T19:00:00",
                "glucoseLevel", 142,
                "beforeMeal", false,
                "tooMuchFood", true,
                "notEnoughFood", false,
                "notes", "Dinner"
        ));

        mockMvc.perform(post("/api/glucose-readings/import")
                        .cookie(userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("readings", batch))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importedCount").value(2))
                .andExpect(jsonPath("$.duplicateCount").value(2))
                .andExpect(jsonPath("$.invalidCount").value(2))
                .andExpect(jsonPath("$.errors", hasSize(2)))
                .andExpect(jsonPath("$.errors[0].rowIndex").value(3))
                .andExpect(jsonPath("$.errors[1].rowIndex").value(4));

        // User A now has 3 readings total (1 seeded + 2 imported), sorted desc by readingAt
        mockMvc.perform(get("/api/glucose-readings").cookie(userA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].glucoseLevel").value(142))
                .andExpect(jsonPath("$[0].tooMuchFood").value(true))
                .andExpect(jsonPath("$[1].glucoseLevel").value(108))
                .andExpect(jsonPath("$[1].beforeMeal").value(false))
                .andExpect(jsonPath("$[1].notes").value("Morning check"))
                .andExpect(jsonPath("$[2].glucoseLevel").value(95));

        // User B does NOT see User A's imported readings
        mockMvc.perform(get("/api/glucose-readings").cookie(userB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void passwordResetFullFlowAntiEnumerationInvalidationAndSingleUse() throws Exception {
        String email = "reset-user@example.com";
        registerUser(email, "OldPassword123!");

        // Anti-enumeration: non-existent email returns identical 200 OK and sends no email
        MvcResult unknownResult = mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "nobody@example.com"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message")
                        .value("If an account with that email exists, a password reset link has been sent."))
                .andReturn();

        verifyNoEmailsSent();

        // Registered email returns identical 200 OK message and sends email
        MvcResult knownResult = mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "RESET-USER@EXAMPLE.COM"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message")
                        .value("If an account with that email exists, a password reset link has been sent."))
                .andReturn();

        assertEquals(
                unknownResult.getResponse().getContentAsString(),
                knownResult.getResponse().getContentAsString()
        );

        assertEquals(1, recordingEmailService.getSentEmails().size());
        RecordingPasswordResetEmailService.SentEmail firstSent = recordingEmailService.getSentEmails().get(0);
        assertEquals(email, firstSent.toEmail());
        assertEquals("Jane", firstSent.firstName());
        assertEquals(30, firstSent.expirationMinutes());

        String firstResetUrl = firstSent.resetUrl();
        assertTrue(firstResetUrl.startsWith("http://localhost:5173/reset-password?token="));
        String firstToken = firstResetUrl.substring(firstResetUrl.indexOf("token=") + "token=".length());

        // Validate endpoint returns true for issued token and false for bogus / missing token
        mockMvc.perform(get("/api/auth/reset-password/validate").param("token", firstToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true));

        mockMvc.perform(get("/api/auth/reset-password/validate").param("token", "not-a-valid-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false));

        mockMvc.perform(get("/api/auth/reset-password/validate"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false));

        // Second reset request invalidates the first token and issues a new valid token
        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk());

        assertEquals(2, recordingEmailService.getSentEmails().size());
        String secondResetUrl = recordingEmailService.getSentEmails().get(1).resetUrl();
        String secondToken = secondResetUrl.substring(secondResetUrl.indexOf("token=") + "token=".length());
        assertNotEquals(firstToken, secondToken);

        mockMvc.perform(get("/api/auth/reset-password/validate").param("token", firstToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false));

        mockMvc.perform(get("/api/auth/reset-password/validate").param("token", secondToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true));

        // Invalid new password (< 8 chars) returns 400 Bad Request
        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", secondToken,
                                "newPassword", "short"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword").exists());

        // Reset password with valid token succeeds and clears auth cookie
        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", secondToken,
                                "newPassword", "BrandNewPass456!"
                        ))))
                .andExpect(status().isOk())
                .andExpect(cookie().maxAge("ht_token", 0))
                .andExpect(jsonPath("$.message")
                        .value("Your password has been reset. You can now sign in with your new password."));

        // Old password no longer works (401)
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "OldPassword123!"
                        ))))
                .andExpect(status().isUnauthorized());

        // New password works (200)
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "BrandNewPass456!"
                        ))))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("ht_token"));

        // Single-use: token is now invalid and cannot be reused
        mockMvc.perform(get("/api/auth/reset-password/validate").param("token", secondToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false));

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", secondToken,
                                "newPassword", "AnotherPass789!"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("This password reset link is invalid or has expired. Please request a new one."));
    }

    @Test
    void passwordResetExpiredTokenAndRateLimit() throws Exception {
        String email = "reset-limits@example.com";
        registerUser(email, "InitialPass123!");

        // Request #1: expire it in the DB and verify validate + reset both fail
        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk());

        assertEquals(1, recordingEmailService.getSentEmails().size());
        String url1 = recordingEmailService.getSentEmails().get(0).resetUrl();
        String token1 = url1.substring(url1.indexOf("token=") + "token=".length());

        PasswordResetToken storedToken = passwordResetTokenRepository
                .findByTokenHash(PasswordResetService.hashToken(token1))
                .orElseThrow();
        storedToken.setExpiresAt(Instant.now().minus(5, ChronoUnit.MINUTES));
        passwordResetTokenRepository.saveAndFlush(storedToken);

        mockMvc.perform(get("/api/auth/reset-password/validate").param("token", token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false));

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", token1,
                                "newPassword", "NewValidPass123!"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("This password reset link is invalid or has expired. Please request a new one."));

        // Requests #2 and #3 succeed and send emails (total 3 in window)
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/api/auth/forgot-password")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("email", email))))
                    .andExpect(status().isOk());
        }

        assertEquals(3, recordingEmailService.getSentEmails().size());

        // Request #4 exceeds maxRequestsPerWindow (3): still returns 200 OK (anti-enumeration), no additional email
        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message")
                        .value("If an account with that email exists, a password reset link has been sent."));

        assertEquals(3, recordingEmailService.getSentEmails().size());
    }

    @Test
    void actuatorHealthRemainsUpWithoutSmtp() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    private void verifyNoEmailsSent() {
        assertEquals(0, recordingEmailService.getSentEmails().size());
    }
}
