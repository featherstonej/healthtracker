import { Component, OnInit, ViewChild, ChangeDetectionStrategy, Input, ChangeDetectorRef } from '@angular/core';
import { ChartDataSets, ChartOptions } from 'chart.js';
import { Color, BaseChartDirective, Label } from 'ng2-charts';
import * as pluginAnnotations from 'chartjs-plugin-annotation';
import { SugarReadingService } from 'src/app/services/sugar-reading.service';

@Component({
  selector: 'app-avg-sugar-chart',
  templateUrl: './avg-sugar-chart.component.html',
  styleUrls: ['./avg-sugar-chart.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AvgSugarChartComponent implements OnInit {
  @Input() gReadings: number[];
  beforeMeal: number[] = [];
  tooMuchFood: number[] = [];
  notEnoughFood: number[] = [];

  // Setup Chart variables
  public chartType: string = 'line';
  public lineChartLabels: Label[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  public lineChartData: ChartDataSets[] = [
    { data: this.gReadings, label: 'Blood Sugar' }
  ];
  public lineChartOptions: (ChartOptions & { annotation: any }) = {
    responsive: true,
    scales: {
      // We use this empty structure as a placeholder for dynamic theming.
      xAxes: [{}],
      yAxes: [
        {
          id: 'y-axis-0',
          position: 'left',
        },
        {
          id: 'y-axis-1',
          position: 'right',
          gridLines: {
            color: 'rgba(255,0,0,0.3)',
          },
          ticks: {
            fontColor: 'red',
          }
        }
      ]
    },
    annotation: {
      annotations: [
        {
          type: 'line',
          mode: 'vertical',
          scaleID: 'x-axis-0',
          value: '',
          borderColor: 'orange',
          borderWidth: 2,
          label: {
            enabled: true,
            fontColor: 'orange',
            content: 'LineAnno'
          }
        },
      ],
    },
  };
  public lineChartColors: Color[] = [
    { // grey
      backgroundColor: 'rgba(148,159,177,0.2)',
      borderColor: 'rgba(148,159,177,1)',
      pointBackgroundColor: 'rgba(148,159,177,1)',
      pointBorderColor: '#fff',
      pointHoverBackgroundColor: '#fff',
      pointHoverBorderColor: 'rgba(148,159,177,0.8)'
    }
  ];
  public lineChartLegend = true;
  public lineChartType = 'line';
  public lineChartPlugins = [pluginAnnotations];

  @ViewChild(BaseChartDirective, { static: true }) chart: BaseChartDirective;
  numberOfTicks = 0;
  constructor(private sServ: SugarReadingService) {}

  ngOnInit(): void {
    console.log(this.gReadings);
    setTimeout( myFunc => {
      this.sServ.getAvgSugarByUser(JSON.parse(sessionStorage.getItem('user'))).subscribe(
        res => {
          console.log(res);
          res.forEach(element => {
            this.gReadings.push(element);
          });
        },
        error => {
          console.log('Error: ', error);
        }
      );
    }, 1000);
  }
  public chartClicked(e: any): void { }
  public chartHovered(e: any): void { }
}
