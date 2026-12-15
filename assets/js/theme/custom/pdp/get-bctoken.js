import $ from 'jquery';

export default function () {
  $.ajax({
    url: "/customer/current.jwt?app_client_id=dl7c39mdpul6hyc489yk0vzxl6jesyx"
}).done(function(bctoken) { 
localStorage.setItem("bigcommerceJSONWebToken", bctoken);

  const settings = {
		async: true,
		crossDomain: true,
		url: `https://api-b2b.bigcommerce.com/api/io/auth/storefront?jwtToken=${bctoken}`,
		method: 'GET',
		headers: {}
	  };
	  
	  $.ajax(settings).done(function (response) {
		localStorage.setItem("bigcommerceB2BAuthToken", response.data.token);
	  });


});  
}
