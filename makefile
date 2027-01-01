.PHONY: i ci ri dev build

# PACKAGES ####################################################################
i:
	npm install

ci:
	npm ci

ri:
	rm -rf node_modules package-lock.json
	make i

# DEVELOPMENT #################################################################
dev:
	npm run dev

build:
	npm run build
