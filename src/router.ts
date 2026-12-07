import { createRouter } from '@solidjs/router';
import Home from './routes/Home';
import Recipe from './routes/Recipe';
import EditRecipe from './routes/EditRecipe';
import NewRecipe from './routes/NewRecipe';
import Search from './routes/Search';
import Invite from './routes/Invite';

export const Router = createRouter({
    routes: [
        { path: '/', component: Home },
        { path: '/recipe/new', component: NewRecipe },
        { path: '/recipe/details/:id', component: Recipe },
        { path: '/recipe/edit/:id', component: EditRecipe },
        { path: '/search', component: Search },
        { path: '/invite', component: Invite },
    ],
});

export const { paths } = Router;
