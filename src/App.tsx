import { Loading } from 'solid-js';
import '@picocss/pico/css/pico.min.css';
import './App.css';
import SearchBox from './components/SearchBox';
import UserMenu from './components/UserMenu';
import { paths, Router } from './router';

export default function App() {
    return (
        <Router>
            {(props) => (
                <>
                    <header class="site-header">
                        <a href={paths()} aria-label="Chef Sara's Kitchen, home">
                            <div class="container">
                                <h1>Chef Sara's Kitchen</h1>
                            </div>
                        </a>
                    </header>
                    <div class="search-bar">
                        <div class="container">
                            <UserMenu />
                            <SearchBox />
                        </div>
                    </div>
                    <main class="container">
                        <Loading fallback={<p aria-busy="true">Loading…</p>}>{props.children}</Loading>
                    </main>
                </>
            )}
        </Router>
    );
}
