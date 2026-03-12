FROM node:25-alpine AS base

RUN apk add --no-cache openssl

# Set working directory
WORKDIR /usr/src/app


FROM base AS production

# Copy app source
COPY ./nextjs /usr/src/app

# Install dependencies and build the app
RUN yarn install && \
    yarn run lint && \
    yarn run build

# Set startup command for production
CMD ["yarn", "start"]
