-- Only admins create staff accounts. The API checks the system role as well;
-- this removes the grant so clients do not offer the action to registrars.
DELETE FROM "AuthorityPermission" p
USING "AuthorityBundle" b
WHERE b."id" = p."authorityBundleId"
  AND b."name" = 'REGISTRAR'
  AND p."resourceSlug" = 'system:users'
  AND p."actionSlug" = 'create';
