package com.healthtracker;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class HealthTrackerIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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
}
