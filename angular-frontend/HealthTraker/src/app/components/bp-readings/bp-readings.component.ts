import { Component, OnInit, ViewChild } from '@angular/core';
import { BloodPressureReading } from '../../models/blood-pressure-reading';
import { MatTableDataSource } from '@angular/material/table';
import { BpReadingService } from '../../services/bp-reading.service';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { ChartDataSets, ChartOptions } from 'chart.js';
import { Color, BaseChartDirective, Label } from 'ng2-charts';
import * as pluginAnnotations from 'chartjs-plugin-annotation';
import { Router } from '@angular/router';

@Component({
  selector: 'app-bp-readings',
  templateUrl: './bp-readings.component.html',
  styleUrls: ['./bp-readings.component.css']
})
export class BpReadingsComponent implements OnInit {

  isLoading = true;
  displayedColumns: string[] = ['readingDate', 'systolic', 'diastolic', 'heartRate'];
  datasource = new MatTableDataSource<BloodPressureReading>();
  readings: BloodPressureReading[] = [];
  systolicAry: number[] = [];
  diastolicAry: number[] = [];
  heartRateAry: number[] = [];
  year: number = new Date().getFullYear();

  // Setup Chart variables
  public chartType: string = 'line';
  public lineChartLabels: Label[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  public lineChartData: ChartDataSets[] = [
    {data: this.systolicAry, label: 'Systolic'},
    {data: this.diastolicAry, label: 'Diastolic'},
    {data: this.heartRateAry, label: 'Heart Rate'}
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

  @ViewChild(BaseChartDirective, { static: true }) chart: BaseChartDirective;
  @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  constructor(private bpServ: BpReadingService,
              private router: Router) { }

  ngOnInit(): void {
    // Check to make sure a user is logged in
    if(sessionStorage.getItem('user') === null) {
      this.router.navigate(['/']);
    }
    setTimeout( myFunc => {
    // Get data for the table
    this.bpServ.getBPByUserYear(JSON.parse(sessionStorage.getItem('user')), this.year).subscribe(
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
    // Get the average readings from the database
    this.bpServ.getAvgBPByUserByYear(JSON.parse(sessionStorage.getItem('user')), this.year).subscribe(
      res => {
        // Seperate each piece of data into seperate datasets
        res.dia.forEach(element => {
          this.diastolicAry.push(element);
        });
        res.sys.forEach(element => {
          this.systolicAry.push(element);
        });
        res.heart.forEach(element => {
          this.heartRateAry.push(element);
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
