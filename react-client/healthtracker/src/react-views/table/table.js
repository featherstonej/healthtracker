import { Component } from 'react';

class Table extends Component {

    data = this.props.data;

    createDataSource() {

    }

    render() {
        return <tbody>
        {this.data.map((datum, index) => {
          return (
            <tr key={datum.id}>
              {Object.keys(this.headers).map((header, index) => {
                  <td key={index}>
                      <span>{datum[header]}</span>                      
                  </td>

              })}
            </tr>
          );
        })}
      </tbody>
    }

    
}

export default Table;