FROM node:25-alpine AS base

RUN apk add --no-cache openssl

# Set working directory
WORKDIR /usr/src/app


FROM base AS dev

# Copy manifests first so the install layer is cached separately from source
COPY ./nextjs/package.json ./nextjs/yarn.lock ./

RUN yarn install

# Copy the rest of the source and build
COPY ./nextjs .

RUN yarn run lint && \
    yarn run build

# command for development
# CMD ["yarn","dev","-H","0.0.0.0","-p","3000"]
CMD ["sh", "-c", "yarn install && yarn dev -H 0.0.0.0 -p 3000"]

# # Set startup command for production
# CMD ["yarn", "start"]
