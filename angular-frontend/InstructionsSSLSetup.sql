/* REQUIREMENTS: OpenSSL, VS Code
 * 
 * 1. Ensure that the backend application is running and all the sql tasks have been completed.
 * 
 * 2. Inside VS Code in the project folder run the npm install command.
 * 
 * 3. Change into the certs directory and run the following command.
 * 		openssl req -new -x509 -newkey rsa:2048 -sha256 -nodes -keyout localhost.key -days 3560 -out localhost.crt
 * 
 * 4. If you changed the backend server port from 9002 or url from https://localhost, 
 * you will need to update the environment.ts file.
 * 
 * 5. To start the application, run the following command.
 * 		ng serve --ssl --ssl-key certs/localhost.key --ssl-cert certs/localhost.crt
 * 
 * 6. In a browser navigate to https://localhost:4200/
 *  
 */