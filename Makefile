.PHONY: dev build typecheck test clean docker docker-up docker-down k8s-apply help

APP_NAME := forsa-finance

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

dev: ## Start dev server (frontend + backend concurrently)
	cd finance && npm run dev:all

dev-frontend: ## Start frontend dev server only
	cd finance && npm run dev

dev-backend: ## Start backend dev server only
	cd finance && npm run dev:backend

typecheck: ## Typecheck frontend + backend
	cd finance && npm run typecheck
	cd finance/backend && npx tsc --noEmit

build: typecheck ## Build frontend SSG + backend
	cd finance && npm run build
	cd finance/backend && npm run build

test: ## Run all tests
	cd finance && npm test

test-e2e: ## Run Playwright e2e tests
	cd finance && npm run test:e2e

clean: ## Clean build artifacts
	rm -rf finance/.next finance/out finance/backend/dist

docker-build: ## Build Docker images
	docker compose -f finance/docker-compose.yml build

docker-up: ## Start all Docker services
	docker compose -f finance/docker-compose.yml up -d

docker-down: ## Stop all Docker services
	docker compose -f finance/docker-compose.yml down -v

docker-logs: ## View Docker logs
	docker compose -f finance/docker-compose.yml logs -f

docker-push: ## Tag and push images to registry
	@echo "Usage: make docker-push REGISTRY=myregistry.com"
	docker tag forsa-backend:latest $(REGISTRY)/forsa-backend:latest
	docker tag forsa-frontend:latest $(REGISTRY)/forsa-frontend:latest
	docker push $(REGISTRY)/forsa-backend:latest
	docker push $(REGISTRY)/forsa-frontend:latest

k8s-apply: ## Deploy to Kubernetes
	kubectl apply -f k8s/

k8s-delete: ## Delete Kubernetes deployment
	kubectl delete -f k8s/

k8s-logs-backend: ## View backend logs
	kubectl -n forsa logs -l app=forsa-backend --tail=100 -f

k8s-logs-frontend: ## View frontend logs
	kubectl -n forsa logs -l app=forsa-frontend --tail=100 -f

k8s-restart: ## Restart all pods
	kubectl -n forsa rollout restart deployment/forsa-backend
	kubectl -n forsa rollout restart deployment/forsa-frontend

seed: ## Seed database with test data
	cd finance && npm run seed

electron-dev: ## Run in Electron dev mode
	cd finance && npm run electron:dev

electron-build: ## Build Electron desktop app
	cd finance && npm run electron:build
