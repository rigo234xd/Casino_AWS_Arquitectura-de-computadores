output "environment_url" {
  description = "URL pública donde queda disponible la app"
  value       = "http://${aws_elastic_beanstalk_environment.env.cname}"
}

output "environment_name" {
  value = aws_elastic_beanstalk_environment.env.name
}

output "application_name" {
  value = aws_elastic_beanstalk_application.app.name
}

output "users_table_name" {
  description = "Nombre de la tabla DynamoDB donde se guardan los usuarios"
  value       = aws_dynamodb_table.users.name
}

output "history_table_name" {
  description = "Nombre de la tabla DynamoDB donde se guarda el historial de movimientos"
  value       = aws_dynamodb_table.history.name
}
