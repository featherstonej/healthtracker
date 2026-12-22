package com.healthtracker.service;

import com.healthtracker.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class PasswordResetEmailService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetEmailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String mailHost;
    private final AppProperties appProperties;

    public PasswordResetEmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.host:}") String mailHost,
            AppProperties appProperties
    ) {
        this.mailSenderProvider = mailSenderProvider;
        this.mailHost = mailHost;
        this.appProperties = appProperties;
    }

    public void sendPasswordResetEmail(
            String toEmail,
            String firstName,
            String resetUrl,
            int expirationMinutes
    ) {
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailHost == null || mailHost.isBlank() || mailSender == null) {
            log.warn(
                    "SMTP is not configured (MAIL_HOST is blank). Password reset link for {} (expires in {} min): {}",
                    toEmail,
                    expirationMinutes,
                    resetUrl
            );
            return;
        }

        String greetingName = (firstName != null && !firstName.isBlank()) ? firstName.trim() : "there";
        String body = """
                Hi %s,

                We received a request to reset your HealthTracker password.
                Click the link below to choose a new password:

                %s

                This link will expire in %d minutes and can only be used once.

                If you did not request a password reset, you can safely ignore this email.

                — The HealthTracker Team
                """.formatted(greetingName, resetUrl, expirationMinutes);

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(appProperties.getMail().getFrom());
        message.setTo(toEmail);
        message.setSubject("Reset your HealthTracker password");
        message.setText(body);

        try {
            mailSender.send(message);
        } catch (MailException ex) {
            log.error("Failed to send password reset email to {}", toEmail, ex);
        }
    }
}
