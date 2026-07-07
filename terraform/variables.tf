variable "aws_region" {
  description = "Región de AWS donde se despliega todo"
  type        = string
  default     = "us-east-1"
}

variable "app_name" {
  description = "Nombre de la aplicación Elastic Beanstalk"
  type        = string
  default     = "casino-app"
}

variable "env_name" {
  description = "Nombre del entorno Elastic Beanstalk"
  type        = string
  default     = "casino-app-prod"
}

variable "instance_type" {
  description = "Tipo de instancia EC2 usada por el entorno"
  type        = string
  default     = "t3.micro"
}

variable "environment_type" {
  description = "SingleInstance (sin balanceador, más barato) o LoadBalanced"
  type        = string
  default     = "SingleInstance"
}

variable "source_dir" {
  description = "Ruta al código fuente de la app que se empaqueta y sube a Elastic Beanstalk (relativa a este módulo)"
  type        = string
  default     = ".."
}
