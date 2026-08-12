CREATE TABLE `saved_scans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionToken` varchar(128) NOT NULL,
	`websiteUrl` varchar(512) NOT NULL,
	`websiteTitle` text,
	`score` decimal(5,2) NOT NULL,
	`auditResults` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `saved_scans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `team_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp NOT NULL,
	CONSTRAINT `team_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `team_sessions_token_unique` UNIQUE(`token`)
);
