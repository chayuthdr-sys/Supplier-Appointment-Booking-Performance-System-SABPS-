FROM python:3.9-slim
ENV TZ=Asia/Bangkok
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone
WORKDIR /app
COPY . .
RUN pip install flask pandas openpyxl waitress psycopg2-binary
EXPOSE 8080
CMD ["python", "app.py"]

