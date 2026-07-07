# Plataforma administrada de Elastic Beanstalk que corre contenedores Docker
# (single-container: EB ejecuta "docker build" con el Dockerfile del bundle)
data "aws_elastic_beanstalk_solution_stack" "docker" {
  most_recent = true
  name_regex  = "^64bit Amazon Linux 2023.*running Docker$"
}

resource "random_id" "suffix" {
  byte_length = 4
}

# Bucket donde se sube el .zip con el código fuente (Dockerfile incluido)
resource "aws_s3_bucket" "eb_bundle" {
  bucket        = "${var.app_name}-eb-bundle-${random_id.suffix.hex}"
  force_destroy = true
}

# Empaqueta el proyecto (Dockerfile, server/, src, package.json, etc.)
data "archive_file" "app_zip" {
  type        = "zip"
  source_dir  = var.source_dir
  output_path = "${path.module}/build/app.zip"

  excludes = [
    "node_modules",
    "dist",
    ".git",
    ".yarn",
    "terraform",
  ]
}

resource "aws_s3_object" "app_bundle" {
  bucket = aws_s3_bucket.eb_bundle.id
  key    = "app-${data.archive_file.app_zip.output_md5}.zip"
  source = data.archive_file.app_zip.output_path
  etag   = data.archive_file.app_zip.output_md5
}

# ---- Rol IAM que usan las instancias EC2 del entorno ----
resource "aws_iam_role" "eb_ec2_role" {
  name = "${var.app_name}-eb-ec2-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "web_tier" {
  role       = aws_iam_role.eb_ec2_role.name
  policy_arn = "arn:aws:iam::aws:policy/AWSElasticBeanstalkWebTier"
}

resource "aws_iam_role_policy_attachment" "multicontainer_docker" {
  role       = aws_iam_role.eb_ec2_role.name
  policy_arn = "arn:aws:iam::aws:policy/AWSElasticBeanstalkMulticontainerDocker"
}

resource "aws_iam_instance_profile" "eb_ec2_profile" {
  name = "${var.app_name}-eb-ec2-profile"
  role = aws_iam_role.eb_ec2_role.name
}

# ---- Tabla DynamoDB para usuarios (persiste aunque se destruya la instancia EC2) ----
resource "aws_dynamodb_table" "users" {
  name         = "${var.app_name}-users"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "username"

  attribute {
    name = "username"
    type = "S"
  }
}

# Tabla DynamoDB con el historial de movimientos (apuestas, ganancias, depósitos)
# de todos los usuarios. Clave de partición userId + clave de orden id (ordenable
# cronológicamente), para poder consultar el historial de un usuario o escanear
# todo para las estadísticas del panel de administrador.
resource "aws_dynamodb_table" "history" {
  name         = "${var.app_name}-history"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "userId"
  range_key    = "id"

  attribute {
    name = "userId"
    type = "S"
  }

  attribute {
    name = "id"
    type = "S"
  }
}

# Permiso para que las instancias EC2 del entorno lean/escriban en la tabla de usuarios
resource "aws_iam_role_policy" "dynamodb_users_access" {
  name = "${var.app_name}-dynamodb-users-access"
  role = aws_iam_role.eb_ec2_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:Query",
        "dynamodb:UpdateItem",
        "dynamodb:Scan",
      ]
      Resource = aws_dynamodb_table.users.arn
      }, {
      Effect = "Allow"
      Action = [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:Query",
        "dynamodb:Scan",
      ]
      Resource = aws_dynamodb_table.history.arn
    }]
  })
}

# Secreto usado para firmar los JWT de sesion (generado, no hardcodeado)
resource "random_password" "jwt_secret" {
  length  = 48
  special = true
}

# ---- Rol de servicio que usa Elastic Beanstalk para administrar el entorno ----
resource "aws_iam_role" "eb_service_role" {
  name = "${var.app_name}-eb-service-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "elasticbeanstalk.amazonaws.com" }
      Action    = "sts:AssumeRole"
      Condition = {
        StringEquals = { "sts:ExternalId" = "elasticbeanstalk" }
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "eb_service_health" {
  role       = aws_iam_role.eb_service_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSElasticBeanstalkEnhancedHealth"
}

resource "aws_iam_role_policy_attachment" "eb_service_managed_updates" {
  role       = aws_iam_role.eb_service_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSElasticBeanstalkManagedUpdatesCustomerRolePolicy"
}

# ---- Aplicación y versión ----
resource "aws_elastic_beanstalk_application" "app" {
  name        = var.app_name
  description = "App React (Casino demo) desplegada como contenedor Docker en Elastic Beanstalk"
}

resource "aws_elastic_beanstalk_application_version" "version" {
  name        = "v-${data.archive_file.app_zip.output_md5}"
  application = aws_elastic_beanstalk_application.app.name
  bucket      = aws_s3_bucket.eb_bundle.id
  key         = aws_s3_object.app_bundle.key
}

# ---- Entorno ----
resource "aws_elastic_beanstalk_environment" "env" {
  name                = var.env_name
  application         = aws_elastic_beanstalk_application.app.name
  solution_stack_name = data.aws_elastic_beanstalk_solution_stack.docker.name
  version_label       = aws_elastic_beanstalk_application_version.version.name

  setting {
    namespace = "aws:autoscaling:launchconfiguration"
    name      = "IamInstanceProfile"
    value     = aws_iam_instance_profile.eb_ec2_profile.name
  }

  setting {
    namespace = "aws:autoscaling:launchconfiguration"
    name      = "InstanceType"
    value     = var.instance_type
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment"
    name      = "EnvironmentType"
    value     = var.environment_type
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment"
    name      = "ServiceRole"
    value     = aws_iam_role.eb_service_role.name
  }

  setting {
    namespace = "aws:elasticbeanstalk:application:environment"
    name      = "JWT_SECRET"
    value     = random_password.jwt_secret.result
  }

  setting {
    namespace = "aws:elasticbeanstalk:application:environment"
    name      = "USERS_TABLE"
    value     = aws_dynamodb_table.users.name
  }

  setting {
    namespace = "aws:elasticbeanstalk:application:environment"
    name      = "HISTORY_TABLE"
    value     = aws_dynamodb_table.history.name
  }

  setting {
    namespace = "aws:elasticbeanstalk:application:environment"
    name      = "AWS_REGION"
    value     = var.aws_region
  }
}
