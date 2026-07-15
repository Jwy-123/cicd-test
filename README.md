# Docker Compose CI/CD 실습

기존 프로젝트와 관계없는 독립 실습 환경이다. 현재 범위는 커밋별 Docker 이미지를 빌드하고 EC2의 컨테이너를 교체하는 단계까지이며, 컨테이너 교체 순간에는 짧은 중단이 발생할 수 있다.

## 구성

- `mysql-db`: MySQL 8.3, 기존 외부 볼륨 `mysql-data` 사용
- `community-be`: Node.js/Express 테스트 API
- `community-fe`: Nginx가 제공하는 테스트 정적 페이지
- `nginx-proxy`: FE와 BE로 요청을 전달하는 진입점
- `community-net`: 미리 생성한 외부 네트워크

## 로컬 실행

Docker Desktop을 실행한 뒤 PowerShell에서 다음 명령을 사용한다.

```powershell
docker network inspect community-net *> $null
if ($LASTEXITCODE -ne 0) { docker network create community-net }

docker volume inspect mysql-data *> $null
if ($LASTEXITCODE -ne 0) { docker volume create mysql-data }

Copy-Item .env.example .env
docker compose config
docker compose up -d --build --wait
docker compose ps
Invoke-RestMethod http://localhost/health
Invoke-RestMethod http://localhost/api/message
```

브라우저에서 `http://localhost`에 접속하면 BE가 반환한 배포 메시지가 표시된다.

종료할 때 외부 DB 볼륨을 삭제하지 않으려면 `-v` 옵션을 붙이지 않는다.

```powershell
docker compose down
```

## EC2 최초 준비

```bash
git clone YOUR_REPOSITORY_URL /home/ubuntu/cicd-test
cd /home/ubuntu/cicd-test
docker network inspect community-net >/dev/null 2>&1 || docker network create community-net
docker volume inspect mysql-data >/dev/null 2>&1 || docker volume create mysql-data
cp .env.example .env
chmod 600 .env
nano .env
```

GHCR 패키지가 private이면 `read:packages` 권한의 PAT로 서버에서 로그인한다.

```bash
echo 'YOUR_GITHUB_PAT' | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
```

## GitHub Actions 설정

이 폴더를 별도 GitHub 저장소의 루트로 push한 다음 아래 Actions Secrets를 등록한다.

| Secret | 설명 |
| --- | --- |
| `SERVER_HOST` | EC2 공인 IP 또는 도메인 |
| `SERVER_USER` | 일반적으로 `ubuntu` |
| `SSH_PRIVATE_KEY_B64` | SSH 개인키를 base64로 인코딩한 한 줄 문자열 |

`main` 대상 PR에서는 BE 테스트만 실행한다. `main` push에서는 BE/FE 이미지를 GHCR에 push한다. EC2 Secrets를 등록한 뒤 워크플로를 수동 실행하면, EC2가 정확한 커밋 SHA 이미지들을 pull하여 Compose 서비스를 교체한다. 따라서 EC2를 준비하기 전에도 CI와 이미지 빌드 단계부터 안전하게 확인할 수 있다.

## 기존 MySQL 데이터 확인

`mysql-data`에 기존 DB가 있다면 `.env`의 DB 이름과 계정 정보가 기존 값과 같아야 한다. MySQL의 `MYSQL_*` 초기화 변수는 빈 데이터 디렉터리에서 최초 실행할 때만 적용된다.

```bash
docker volume ls
docker volume inspect mysql-data
docker inspect mysql-db --format '{{json .Mounts}}'
```

Compose 파일의 다음 설정 때문에 디렉터리 접두사가 붙은 새 볼륨이나 네트워크를 만들지 않는다.

```yaml
networks:
  community-net:
    external: true

volumes:
  mysql-data:
    external: true
```

## 다음 실습

현재 CI/CD가 안정적으로 동작한 뒤 `community-be-blue`, `community-be-green` 두 인스턴스, Nginx upstream 전환, 배포 실패 시 자동 롤백을 추가하면 무중단 배포 단계로 넘어갈 수 있다. MySQL은 Blue/Green 교체 대상에 포함하지 않는다.
