import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { UserService } from 'src/app/services/user.service';
import { User } from 'src/app/models/user';
import * as forge from 'node-forge';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit {
  email: string;
  userPassword: string;

  user: User = {
    userId: -1,
    firstName: '',
    lastName: '',
    email: '',
    userPassword: '',
    dateOfBirth: null,
    bloodTypeHolder: null,
    glucoseReadings: null,
    bloodPressureReadings: null
  };
  constructor(private uServ: UserService,
              private router: Router) {}

  ngOnInit(): void {
    if(sessionStorage.getItem('user') !== null) {
      this.router.navigate(['/profile']);
    }
  }
  login() {
    let md = forge.md.sha512.create();
    md.update(this.user.userPassword + this.user.email);
    this.user.userPassword = md.digest().toHex();
    this.uServ.getByEmail(this.user).subscribe(
      res => {
        if (res == null) {
          console.log('error res is null');
        } else {
          this.user = res;
          if(this.user.userPassword === res.userPassword) {
            sessionStorage.setItem('user', JSON.stringify(res));
          } else {
            // TO DO: Send to failed login page.
          }
        }
        
      },
      error => {
        console.log('error: ', error);
      }
    );
  }
}
