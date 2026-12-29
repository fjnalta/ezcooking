# Routes

## Public
| Method | Route | Description |
| --- | --- | --- |
| GET | `/` | Latest recipes |
| GET | `/browse` | All recipes |
| GET | `/category` | Category overview |
| GET | `/category/:category` | Recipes of a category |
| GET | `/category/:category/sub/:subcategory` | Recipes of a subcategory |
| GET | `/dish/:id` | Single recipe |
| GET | `/login` | Login form |
| POST | `/login` | Login, limited to 10 failed attempts per 15 minutes and IP |
| POST | `/logout` | Logout |

## Logged in users
| Method | Route | Description |
| --- | --- | --- |
| GET | `/dish` | Form for a new recipe |
| POST | `/dish` | Create recipe |
| GET | `/dish/:id/edit` | Edit form (owner or admin) |
| POST | `/dish/:id` | Update recipe (owner or admin) |
| DELETE | `/dish/:id` | Delete recipe (owner) |
| GET | `/myDishes` | Own recipes |
| GET | `/user/:id` | Recipes of a user |
| GET | `/settings` | Settings |
| POST | `/settings/password` | Change own password |
| GET | `/units` | Units as JSON |
| GET | `/ingredients/:id` | Ingredients of a recipe as JSON |

## Admins
| Method | Route | Description |
| --- | --- | --- |
| GET | `/admin` | Admin menu |
| POST | `/admin/users` | Create user |
| POST | `/admin/users/:id/password` | Set password |
| POST | `/admin/users/:id/role` | Set role |
| POST | `/admin/users/:id/delete` | Delete user |
| GET | `/dish/:id/assign` | Take over recipe |
| POST | `/category` | Create category |
