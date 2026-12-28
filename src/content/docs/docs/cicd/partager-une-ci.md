---
title: Partager une CI entre dépôts
description: Un workflow réutilisable et un dépôt modèle sur Forgejo, pour ne pas recopier la CI d'un projet à l'autre.
lastUpdated: 2026-12-28
ia: true
sidebar:
  order: 3
---

**Pour qui :** une organisation [Forgejo](https://codeberg.org/forgejo/forgejo) avec plusieurs projets livrés en image. Les étapes elles-mêmes sont décrites dans [Construire une CI pour une image de conteneur](/docs/cicd/construire-une-ci-image/).

## Deux outils complémentaires

| Outil | Contenu | Effet d'une amélioration |
|---|---|---|
| Workflow réutilisable (`ci-templates`) | La logique de la CI | Tous les projets en profitent |
| Dépôt modèle (`template-container-image`) | Le squelette d'un projet | Seuls les nouveaux dépôts l'ont |

```mermaid
flowchart LR
    MODEL["Dépôt modèle"] -->|"crée"| APP["Dépôt<br/>du projet"]
    APP -->|"appelle"| SHARED["ci-templates"]
```

## Les accès au registre

Le jeton automatique d'un job ne permet pas de pousser une image. Le workflow utilise donc deux secrets, déclarés dans les paramètres **Actions** de l'organisation ou du dépôt :

| Secret | Valeur |
|---|---|
| `REGISTRY_USER` | Le compte propriétaire du jeton |
| `REGISTRY_TOKEN` | Un jeton d'accès de ce compte, avec la portée `write:package` |

Le jeton se crée dans les paramètres du compte, partie **Applications**.

:::caution
Cet essai utilise un jeton du compte personnel. C'est le plus rapide, mais il agit au nom de son propriétaire, partout où celui-ci peut publier. Vérifier au minimum que sa portée se limite aux paquets.
:::

## Le workflow partagé

```yaml
# .forgejo/workflows/container-image.yml
name: Container image

on:
  workflow_call:
    inputs:
      image-name:
        required: true
        type: string
      context:
        type: string
        default: '.'
      dockerfile:
        type: string
        default: Dockerfile
      port:
        type: string
        default: '8080'
      path:
        type: string
        default: /

jobs:
  lint:
    runs-on: docker
    container:
      image: node:24-bookworm
    env:
      DOCKERFILE: ${{ inputs.dockerfile }}
      # renovate: image
      HADOLINT_IMAGE: hadolint/hadolint:v2.17.0
      # renovate: image
      ACTIONLINT_IMAGE: rhysd/actionlint:1.7.12
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Install Docker client
        run: apt-get update && apt-get install -y --no-install-recommends docker.io

      - name: Lint Dockerfile
        run: docker run --rm -i "$HADOLINT_IMAGE" hadolint --failure-threshold warning - < "$DOCKERFILE"

      - name: Lint workflows
        run: |
          status=0
          for file in .forgejo/workflows/*.yml; do
            echo "== $file"
            docker run --rm -i "$ACTIONLINT_IMAGE" -ignore 'label ".+" is unknown' - < "$file" || status=1
          done
          exit $status

  image:
    needs: lint
    runs-on: docker
    container:
      image: node:24-bookworm
    env:
      IMAGE_NAME: ${{ inputs.image-name }}
      CONTEXT: ${{ inputs.context }}
      DOCKERFILE: ${{ inputs.dockerfile }}
      PORT: ${{ inputs.port }}
      HTTP_PATH: ${{ inputs.path }}
      LOCAL_IMAGE: ci-local/${{ inputs.image-name }}:run-${{ github.run_id }}
      # renovate: image
      BUSYBOX_IMAGE: busybox:1.37
      # renovate: image
      TRIVY_IMAGE: aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Install Docker client
        run: apt-get update && apt-get install -y --no-install-recommends docker.io

      - name: Build image
        run: |
          docker build --pull \
            --label "org.opencontainers.image.source=$GITHUB_SERVER_URL/$GITHUB_REPOSITORY" \
            -f "$DOCKERFILE" -t "$LOCAL_IMAGE" "$CONTEXT"

      - name: Smoke test
        run: |
          name="smoke-$IMAGE_NAME-$GITHUB_RUN_ID"
          docker run -d --name "$name" "$LOCAL_IMAGE"
          trap 'docker logs "$name"; docker rm -f "$name"' EXIT
          sleep 5
          [ "$(docker inspect -f '{{.State.Running}}' "$name")" = "true" ]
          if [ "$PORT" != "0" ]; then
            docker run --rm --network "container:$name" "$BUSYBOX_IMAGE" \
              wget -q -O /dev/null "http://127.0.0.1:$PORT$HTTP_PATH"
          fi

      - name: Scan image
        run: |
          docker run --rm -v /var/run/docker.sock:/var/run/docker.sock "$TRIVY_IMAGE" \
            image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "$LOCAL_IMAGE"

      - name: Push image
        if: ${{ !startsWith(github.event.repository.name, 'template-') }}
        env:
          REGISTRY_USER: ${{ secrets.REGISTRY_USER }}
          REGISTRY_TOKEN: ${{ secrets.REGISTRY_TOKEN }}
        run: |
          case "$GITHUB_REF" in
            refs/pull/*) tags="pr-$(echo "$GITHUB_REF" | cut -d/ -f3)" ;;
            refs/heads/main) tags="main sha-$(echo "$GITHUB_SHA" | cut -c1-7)" ;;
            refs/tags/v*) tags="${GITHUB_REF#refs/tags/} latest" ;;
            *) echo "No push for $GITHUB_REF"; exit 0 ;;
          esac
          registry="${GITHUB_SERVER_URL#*://}"
          image="$registry/$(echo "$GITHUB_REPOSITORY_OWNER" | tr '[:upper:]' '[:lower:]')/$IMAGE_NAME"
          echo "$REGISTRY_TOKEN" | docker login "$registry" -u "$REGISTRY_USER" --password-stdin
          for tag in $tags; do
            docker tag "$LOCAL_IMAGE" "$image:$tag"
            docker push "$image:$tag"
          done

      - name: Clean up
        if: always()
        run: docker rmi -f "$LOCAL_IMAGE" || true
```

Les variables s'écrivent `github.…`. Forgejo accepte aussi `forgejo.…`, mais actionlint ne le connaît pas et fait échouer le lint.

## L'appel depuis un projet

```yaml
# .forgejo/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
    tags: ['v*']
  pull_request:

jobs:
  test:
    runs-on: docker
    container:
      image: node:26-bookworm
    steps:
      - uses: actions/checkout@v7
      - run: npx --yes "$(node -p 'require("./package.json").packageManager')" ci
      - run: npm test
      - run: npm run check

  shared-pipeline:
    needs: test
    uses: mon-orga/ci-templates/.forgejo/workflows/container-image.yml@v1
    with:
      image-name: mon-site
    secrets: inherit
```

- `test` et `shared-pipeline` sont des noms choisis librement. `needs: test` attend la réussite du job `test` défini au-dessus.
- `uses` appelle le fichier entier : les jobs `lint` et `image` arrivent ensemble.
- Sans `runs-on` sur l'appel, l'interface affiche chaque job. La ligne `shared-pipeline` reste en attente (orange) jusqu'à la fin de ses jobs.
- Les noms des vérifications obligatoires de `main` sont à remettre à jour.

:::caution
Le workflow partagé n'est lisible que si l'organisation est publique et le dépôt non privé. Cela expose aussi ses autres dépôts non privés et ses paquets à qui atteint la forge.
:::

## Le tag v1

Les projets appellent `@v1`. Après une modification du workflow partagé, on déplace ce tag :

```bash
git tag -f v1
git push -f origin v1
```

Pour garder un historique, on pose en plus un tag fixe, par exemple `v1.1.0`.

## Le dépôt modèle

| Fichier | Rôle |
|---|---|
| `.forgejo/workflows/ci.yml` | L'appel au workflow partagé |
| `Dockerfile`, `index.html` | Un exemple qui passe la CI dès le départ |
| `.dockerignore`, `renovate.json`, `README.md` | La base commune |

Pour rester indépendant du langage, les tests d'un nouveau projet se lancent dans une étape de construction du `Dockerfile` (`RUN pytest`, `RUN go test ./...`).

On coche ensuite **dépôt modèle** dans ses paramètres. Son nom commence par `template-` : sa CI vérifie tout sans rien publier.

## Les paquets

Images et charts appartiennent à l'organisation. Le label `org.opencontainers.image.source` sert à rattacher une image à son dépôt. Un paquet qui existait déjà a dû être lié à la main, depuis ses paramètres.

Une règle de nettoyage, dans les paramètres de l'organisation, évite l'accumulation :

| Champ | Valeur |
|---|---|
| Type | Container |
| Versions récentes conservées | 5 |
| Versions à conserver | `(main\|v.+)` |
| Âge minimal pour supprimer | 14 jours |
| Versions à supprimer | `(pr\|sha)-.+` |

On vérifie l'aperçu avant d'activer. La version `latest` est toujours conservée.

## Pistes d'amélioration

Rien de tout cela n'est fait. C'est la liste pour aller plus loin.

- **Un compte dédié à la publication** (robot), membre d'une équipe limitée à ce besoin, à la place du compte personnel.
- **Les [intégrations autorisées](https://forgejo.org/docs/latest/user/api/authorized-integrations/)** de Forgejo 16, qui évitent un jeton permanent. À tester : leur usage avec le registre n'est pas vérifié.
- **Ranger le registre.** Une image se publie sous `<forge>/<organisation>/<nom>`. Le nom peut contenir des niveaux, par exemple `apps/mon-site`. Le workflow partagé est alors à adapter : il réutilise ce nom pour son conteneur de test, qui n'accepte pas `/`.
- **Des organisations séparées** pour isoler réellement les accès, par exemple les applications d'un côté et les outils de l'autre.
