import Table from "../table/table";

class BPReadingsTable extends Table {
    
    data = [
        {
            id: 23123,
            name: 'Jude abaga',
            email: 'jude.abaga@abaga.com',
            date: 1237682923189813,
            status: 'pending'
        },
        {
            id: 23128,
            name: 'Dev abaga',
            email: 'devabaga@abaga.com',
            date: 111237682923189813,
            status: 'verified'
        },
    ]

    render() {
        return <>
        <Table 
            headers={[]} 
            data={this.data} />
        </>;
    }
   
}
export default BPReadingsTable;