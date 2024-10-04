FROM openjdk:8
ADD target/healthtraker-docker.jar healthtraker-docker.jar
EXPOSE 9002
ENTRYPOINT ["java", "-jar", "healthtraker-docker.jar"]