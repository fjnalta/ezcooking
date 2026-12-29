# Routes

## Public
| Method | Route | Description |
| --- | --- | --- |
| GET | `/` | Latest recipes |
| GET | `/browse?search=&page=` | All recipes or search results |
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
| POST | `/dish/:id/delete` | Delete recipe (owner) |
| GET | `/myDishes` | Own recipes |
| GET | `/user/:username` | Recipes of a user |
| GET | `/settings` | Settings |
| POST | `/settings/password` | Change own password |

## Admins
| Method | Route | Description |
| --- | --- | --- |
| GET | `/admin` | Users |
| GET | `/admin/users/new` | Form for a new user |
| POST | `/admin/users` | Create user |
| GET | `/admin/users/:id` | Edit user |
| POST | `/admin/users/:id/password` | Set password |
| POST | `/admin/users/:id/role` | Set role |
| POST | `/admin/users/:id/delete` | Delete user |
| GET | `/admin/categories` | Categories |
| GET | `/admin/categories/new` | Form for a new category |
| POST | `/admin/categories` | Create category |
| GET | `/admin/categories/:id` | Edit category |
| POST | `/admin/categories/:id` | Update category |
| POST | `/admin/categories/:id/delete` | Delete category without subcategories |
| GET | `/admin/categories/:id/subcategories/new` | Form for a new subcategory |
| POST | `/admin/categories/:id/subcategories` | Create subcategory |
| GET | `/admin/subcategories/:id` | Edit subcategory |
| POST | `/admin/subcategories/:id` | Update subcategory |
| POST | `/admin/subcategories/:id/delete` | Delete subcategory without recipes |
| POST | `/dish/:id/assign` | Take over recipe |
