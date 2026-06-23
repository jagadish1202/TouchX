output "cloudfront_domain_name" {
  value       = aws_cloudfront_distribution.cdn.domain_name
  description = "The default domain name of the CloudFront distribution"
}

output "alb_dns_name" {
  value       = aws_lb.alb.dns_name
  description = "The DNS name of the Application Load Balancer"
}

output "s3_bucket_name" {
  value       = aws_s3_bucket.frontend.id
  description = "The S3 bucket name where static React frontend assets must be uploaded"
}

output "alb_security_group_id" {
  value       = aws_security_group.alb_sg.id
  description = "The security group ID of the ALB"
}

output "nlb_dns_name" {
  value       = aws_lb.nlb.dns_name
  description = "The DNS name of the Network Load Balancer"
}
