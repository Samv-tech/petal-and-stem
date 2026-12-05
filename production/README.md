# Separate Production Deployments

## User storefront

Deploy `production/user` to the storefront hosting project. Its Vercel build publishes the generated `dist` folder from the tracked source files.

- Set `config.js` `USER_API_URL` to the hosted User API URL.
- Set `config.js` `ADMIN_API_URL` to the hosted Super Admin API URL.

## Super Admin

Deploy `production/super-admin` to the admin hosting project. Its Vercel build publishes the generated `dist` folder from the tracked source files.

- Set `config.js` `ADMIN_API_URL` to the hosted Super Admin API URL.

## API services

Deploy `user/backend` and `super-admin/backend` as separate Node services.

The user backend forwards orders and enquiries to the Super Admin API, so deploy the Admin API first and set `ADMIN_API_URL` in the User backend environment.
