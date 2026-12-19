#!/bin/bash
# floci runs this once it is ready (LocalStack-style init hook): creates the dev bucket.
# bash /dev/tcp because the image has no curl or aws cli. 409 = it already exists.
set -euo pipefail
exec 3<>/dev/tcp/127.0.0.1/4566
printf 'PUT /%s HTTP/1.0\r\nHost: localhost\r\nContent-Length: 0\r\n\r\n' "${S3_BUCKET:?}" >&3
read -r status <&3
echo "create bucket ${S3_BUCKET}: ${status}"
[[ $status == *" 200"* || $status == *" 409"* ]]
