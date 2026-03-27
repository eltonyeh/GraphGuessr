FROM node:25-alpine AS base

RUN apk add --no-cache openssl

# Set working directory
WORKDIR /usr/src/app


FROM base AS dev

# Copy app source
COPY ./nextjs /usr/src/app

# Install dependencies and build the app
RUN yarn install && \
    yarn run lint && \
    yarn run build

# command for development
CMD ["sh","-c","yarn install && yarn dev -H 0.0.0.0 -p 3000"]

# # Set startup command for production
# CMD ["yarn", "start"]
