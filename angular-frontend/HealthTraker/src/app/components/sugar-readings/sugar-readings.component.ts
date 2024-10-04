import { Component, OnInit, ViewChild } from '@angular/core';
import { GlucoseReading } from 'src/app/models/glucose-reading';
import { SugarReadingService } from 'src/app/services/sugar-reading.service';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { ChartDataSets, ChartOptions } from 'chart.js';
import { Color, BaseChartDirective, Label } from 'ng2-charts';
import { Router } from '@angular/router';

@Component({
  selector: 'app-sugar-readings',
  templateUrl: './sugar-readings.component.html',
  styleUrls: ['./sugar-readings.component.css']
})
export class SugarReadingsComponent implements OnInit {

  // Used to tell the loading spinner to display
  isLoading = true;
  displayedColumns: string[] = ['readingDate', 'glucoseReading', 'beforeMeal', 'tooMuchFood', 'notEnoughFood'];
  datasource = new MatTableDataSource<GlucoseReading>();
  readings: GlucoseReading[] = [];
  gReadings: number[] = [];

  // Setup Chart variables
  public chartType: string = 'line';
  public lineChartLabels: Label[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  public lineChartData: ChartDataSets[] = [
    { data: this.gReadings, label: 'Blood Sugar' },
  ];
  public lineChartOptions: (ChartOptions & { annotation: any }) = {
    responsive: true,
    annotation: {}
  };
  public lineChartColors: Color[] = [
    { // grey
      backgroundColor: 'rgba(148,159,177,0.2)',
      borderColor: 'rgba(148,159,177,1)',
      pointBackgroundColor: 'rgba(148,159,177,1)',
      pointBorderColor: '#fff',
      pointHoverBackgroundColor: '#fff',
      pointHoverBorderColor: 'rgba(148,159,177,0.8)'
    },
    { // dark grey
      backgroundColor: 'rgba(77,83,96,0.2)',
      borderColor: 'rgba(77,83,96,1)',
      pointBackgroundColor: 'rgba(77,83,96,1)',
      pointBorderColor: '#fff',
      pointHoverBackgroundColor: '#fff',
      pointHoverBorderColor: 'rgba(77,83,96,1)'
    },
    { // red
      backgroundColor: 'rgba(255,0,0,0.3)',
      borderColor: 'red',
      pointBackgroundColor: 'rgba(148,159,177,1)',
      pointBorderColor: '#fff',
      pointHoverBackgroundColor: '#fff',
      pointHoverBorderColor: 'rgba(148,159,177,0.8)'
    }
  ];
  public lineChartLegend = true;
  public lineChartType = 'line';
  public lineChartPlugins = [];

   @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
   @ViewChild(MatSort, { static: true }) sort: MatSort;
   constructor(private sServ: SugarReadingService,
              private router: Router) { }

  ngOnInit(): void {
    // Check to make sure a user is logged in
    if(sessionStorage.getItem('user') === null) {
      this.router.navigate(['/']);
    }
    setTimeout(myFunc => {
      this.sServ.getSugarByUser(JSON.parse(sessionStorage.getItem('user'))).subscribe(
        res => {
          this.readings = res;
          this.datasource.data = this.readings;
          this.datasource.sort = this.sort;
          this.datasource.paginator = this.paginator;
        },
        error => {
          console.log('Error: ', error);    // Send errors to the console
        }
      );
      this.sServ.getAvgSugarByUser(JSON.parse(sessionStorage.getItem('user'))).subscribe(
        res => {
          res.forEach(element => {
            this.gReadings.push(element);
          });
          // Stop displaying the loading spinner
          this.isLoading = false;
        },
        error => {
          console.log('Error: ', error);    // Send errors to the console
        }
      );
    }, 1000);
  }
  public chartClicked(e: any): void { }
  public chartHovered(e: any): void { }
}
