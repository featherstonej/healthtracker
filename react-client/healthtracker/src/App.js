import logo from './logo.svg';
import './App.css';
import BloocPressureTable from './react-views/table/table.js';
import UserProfile from './react-views/user/user-profile.js';
import BPReadingsTable from './react-views/blood-pressure/BPReadingsTable.js';

function App() {
  return (
    <div className="App">
      <header className="App-header">
        
      </header>
      <UserProfile/>
      <BPReadingsTable/>
    </div>
  );
}

export default App;
