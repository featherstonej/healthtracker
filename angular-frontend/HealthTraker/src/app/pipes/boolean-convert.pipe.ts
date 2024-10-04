import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'booleanConvert'
})
export class BooleanConvertPipe implements PipeTransform {

  // Convert a boolean to Yes for true and No for false
  transform(value: boolean): string {
    if (value) {
      return 'Yes';
    } else {
      return 'No';
    }
  }

}
