import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { User } from '../models/user';

// Headers for the requests
const httpOptions = {
  dataType: "json",
  headers: new HttpHeaders({ 
    'Content-Type': 'application/json; charset=UTF-8',
    'Accept' : 'application/json',
  // Add our Basic ssl Authorization username and password from the backend SSL setup
  Authorization: 'Basic ' + btoa('admin:rHk#Uov3L^KL0get')})
};

@Injectable({
  providedIn: 'root'
})
export class UserService {
  // Get the endpoint urls from the environment variables
  getUsers: string = environment.getUsers;
  getUserByEmail: string = environment.getUserByEmail;
  createUser: string = environment.createUser;

  // Constructor with the HttpClient defined.
  constructor(private httpCli: HttpClient) { }

  // Function to get a user by email
  getByEmail(user: User): Observable<User> {
    return this.httpCli.post<User>(this.getUserByEmail, user, httpOptions);
  }

  // Function to create new user
  createNewUser(user: User): Observable<User> {
    return this.httpCli.post<User>(this.createUser, user, httpOptions);
  }
}
