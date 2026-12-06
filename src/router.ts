import { createRouter } from '@solidjs/router';
import Home from './routes/Home';
import Recipe from './routes/Recipe';
import Search from './routes/Search';

export const Router = createRouter({
  routes: [
    { path: '/', component: Home },
    { path: '/recipe/details/:id', component: Recipe },
    { path: '/search', component: Search },
  ],
});

export const { paths } = Router;
