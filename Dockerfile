# syntax=docker/dockerfile:1
#
# Multi-stage build for the MovieReservation API.
#   Stage 1 (build):   the full .NET SDK image (~800 MB) compiles and publishes the app.
#   Stage 2 (runtime): the much smaller ASP.NET runtime image (~220 MB) runs it.
# Only the published output is copied into stage 2, so the final image has no SDK,
# no source code and no build tools.
#
# Build:  docker build -t movie-reservation-api .
# Run:    docker run --rm -p 8080:8080 \
#           -e ConnectionStrings__DefaultConnection="Host=...;Port=5432;Database=movie_reservation_db;Username=...;Password=..." \
#           -e Jwt__Key="<random string, at least 32 characters>" \
#           movie-reservation-api

# ---------- Stage 1: build ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy only the project file first and restore NuGet packages.
# Docker caches each step: as long as the .csproj is unchanged, this slow restore
# step is reused and editing a .cs file only re-runs the steps below it.
COPY MovieReservation.csproj ./
RUN dotnet restore

# Now copy the rest of the source (.dockerignore keeps bin/, obj/, Frontend/ etc. out).
COPY . ./
RUN dotnet publish MovieReservation.csproj -c Release -o /app/publish --no-restore

# ---------- Stage 2: runtime ----------
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish ./

# The .NET images listen on port 8080 by default (ASPNETCORE_HTTP_PORTS=8080)
# and provide a non-root user called "app". Running as non-root means a bug in the
# API can't be used to take over the container as root.
EXPOSE 8080
USER $APP_UID

# Secrets are NOT baked into the image. Pass them at run time as environment variables:
#   ConnectionStrings__DefaultConnection, Jwt__Key  (the "__" maps to ":" in configuration)
# ASPNETCORE_ENVIRONMENT defaults to Production, so Development-only endpoints stay off.
ENTRYPOINT ["dotnet", "MovieReservation.dll"]
